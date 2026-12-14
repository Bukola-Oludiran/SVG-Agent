import { blinkEvent, eyePose } from '../src/characters/eyelids'
import {
  actingSheet,
  compilePerformance,
  expressions,
  poses,
  type ActingSheet,
  type ActingBeat,
} from '../src/characters/performance'
import { createFilm, type FilmController } from '../src/film/player'
import type { FilmProject } from '../src/film/core'
import type { Sequence } from '../src/film/continuity/schema'

export function actingControls(
  current: () => FilmProject | undefined,
  sequence: () => Sequence | undefined,
  publish: (film: FilmProject, frame: number) => Promise<void>,
  download: (name: string, value: unknown) => void,
  pause: () => void,
) {
  const node = (id: string) => document.getElementById('act-' + id)!
  const button = (id: string) => node(id) as HTMLButtonElement
  const field = (id: string) => node(id) as HTMLInputElement
  const select = (id: string) => node(id) as HTMLSelectElement
  const panel = document.getElementById('acting') as HTMLDetailsElement
  const note = (s: unknown) => {
    node('note').textContent = String(s)
  }
  const options = (id: string, values: string[]) =>
    select(id).replaceChildren(...values.map((v) => new Option(v, v)))
  options('body', Object.keys(poses))
  let blinkIndex = 0
  let draft: ActingSheet | undefined, accepted: ActingSheet | undefined
  let ticket = 0,
    index = 0
  const mounted: FilmController[] = []
  const history: { film: FilmProject; sheet?: ActingSheet }[] = []
  let pending:
    | (ReturnType<typeof compilePerformance> & {
        base: FilmProject
        frame: number
      })
    | undefined
  function clear() {
    ticket++
    pending = undefined
    field('scrub').disabled = true
    node('drawings').hidden = true
    for (const v of mounted.splice(0)) v.destroy()
    button('apply').disabled = true
  }
  function reset(preserve = false) {
    const saved = preserve ? accepted : undefined
    clear()
    panel.hidden = false
    node('editor').hidden = true
    node('name').textContent = ''
    accepted = draft = undefined
    history.length = 0
    button('save').disabled = true
    note('Open a matching acting sheet to direct this film.')
    if (saved) open(saved, true)
  }
  function strip() {
    if (!draft) return
    node('strip').replaceChildren(
      ...draft.beats.map((beat, i) => {
        const b = document.createElement('button')
        b.textContent = 'F ' + beat.frame + '\n' + beat.pose
        b.setAttribute('aria-pressed', String(index === i))
        b.onclick = () => {
          index = i
          show()
          void preview()
        }
        return b
      }),
    )
  }
  function show() {
    if (!draft) return
    const b = draft.beats[index]!
    select('body').value = b.pose
    select('face').value = b.expression
    select('gaze').value = b.gaze
    select('view').value = b.view
    field('frame').valueAsNumber = b.frame
    field('frame').disabled = index === 0
    field('span').valueAsNumber = b.transition
    field('head').valueAsNumber = b.headDelay
    field('arms').valueAsNumber = b.shoulderDelay
    field('protect').checked = b.recognition
    field('block').checked = draft.blocking
    field('onion').disabled = !index
    button('undo').disabled = !history.length
    button('save').disabled = !accepted
    showEyes()
    showBlink()
    strip()
  }
  function edit() {
    if (!draft) return
    const b = draft.beats[index]!
    b.pose = select('body').value as ActingBeat['pose']
    b.expression = select('face').value as ActingBeat['expression']
    b.gaze = select('gaze').value
    b.view = select('view').value as ActingBeat['view']
    b.frame = field('frame').valueAsNumber
    b.transition = field('span').valueAsNumber
    b.headDelay = field('head').valueAsNumber
    b.shoulderDelay = field('arms').valueAsNumber
    b.recognition = field('protect').checked
    draft.blocking = field('block').checked
    showEyes()
    clear()
    strip()
    note('Draft edited. Preview the pose before applying.')
  }
  function showEyes() {
    if (!draft || draft.compiler === 1) return
    const beat = draft.beats[index]!
    for (const side of ['left', 'right'] as const) {
      const pose = eyePose(beat, side)
      for (const part of ['upper', 'lower'] as const) {
        const id = side + '-' + part
        field(id).valueAsNumber = Math.round(pose[part] * 100)
        node(id + '-out').textContent = field(id).value + '%'
        field(id).oninput = () => {
          const override = (beat.override ??= {})
          const eyes = (override.eyes ??= {})
          const control = (eyes[side] ??= {})
          control[part] = field(id).valueAsNumber / 100
          edit()
        }
      }
    }
    button('lid-reset').disabled = !beat.override?.eyes
    button('lid-reset').onclick = () => {
      if (beat.override) delete beat.override.eyes
      edit()
    }
  }
  function selectedBlink() {
    const raw = draft?.blinks[blinkIndex]
    return typeof raw === 'number' ? blinkEvent.parse({ frame: raw }) : raw
  }
  function showBlink() {
    if (!draft || draft.compiler === 1) return
    const b = selectedBlink()
    select('blink').replaceChildren(
      ...draft.blinks.map(
        (v, i) =>
          new Option(
            'F ' +
              (typeof v === 'number' ? v : v.frame) +
              ' · ' +
              (typeof v === 'number' ? 'both' : v.eye),
            String(i),
          ),
      ),
    )
    select('blink').selectedIndex = blinkIndex
    node('timing').hidden = !b
    button('remove').disabled = button('see').disabled = !b
    button('add').disabled = draft.blinks.length >= 256
    if (!b) return
    select('eye').value = b.eye
    field('closed').valueAsNumber = b.frame
    field('close').valueAsNumber = b.closeFrames
    field('hold').valueAsNumber = b.holdFrames
    field('reopen').valueAsNumber = b.openFrames
  }
  select('blink').onchange = () => {
    blinkIndex = select('blink').selectedIndex
    showBlink()
  }
  for (const id of ['eye', 'closed', 'close', 'hold', 'reopen'])
    field(id).oninput = () => {
      if (!draft) return
      draft.blinks[blinkIndex] = {
        eye: select('eye').value as 'left' | 'right' | 'both',
        frame: field('closed').valueAsNumber,
        closeFrames: field('close').valueAsNumber,
        holdFrames: field('hold').valueAsNumber,
        openFrames: field('reopen').valueAsNumber,
      }
      showBlink()
      edit()
    }
  button('add').onclick = () => {
    if (!draft) return
    const end = Number(field('scrub').max)
    const frame = Math.max(2, Math.min(end - 3, field('scrub').valueAsNumber))
    blinkIndex = draft.blinks.push(frame) - 1
    showBlink()
    edit()
    field('closed').select()
  }
  button('remove').onclick = () => {
    if (!draft) return
    draft.blinks.splice(blinkIndex, 1)
    blinkIndex = Math.max(0, blinkIndex - 1)
    showBlink()
    edit()
  }
  button('see').onclick = () => void preview(selectedBlink()?.frame)
  field('scrub').oninput = () => {
    if (!pending || !mounted[0]) return
    const f = field('scrub').valueAsNumber
    node('time').textContent = String(f)
    pending.frame = pending.impact.range[0]! + f
    previewStatus(f)
    void mounted[0].seek(pending.frame / pending.base.fps).catch(note)
  }

  function previewStatus(frame: number) {
    if (!pending) return
    const { impact } = pending
    const rigs = pending.sheet.profile.controls.eyeDrawings
    if (rigs && impact.eyeChanges) {
      node('drawings').hidden = false
      node('drawings').textContent = impact.eyeChanges
        .map((changes, i) => {
          const poses = rigs[i]!.poses
          let index = changes.length - 1
          while (index > 0 && changes[index]!.frame > frame) index--
          const selected = poses.findIndex(
            (p) => p.target === changes[index]!.target,
          )
          const state =
            selected === poses.length - 1
              ? 'closed'
              : selected === 0
                ? 'open'
                : Math.round(100 * poses[selected]!.closure) + '% closed'
          return (
            (i === 0 ? 'Left' : 'Right') +
            ' · ' +
            state +
            ' (' +
            (selected + 1) +
            '/' +
            poses.length +
            ')'
          )
        })
        .join('   /   ')
    }
    const label = impact.suppressed.includes(frame)
      ? 'Blink suppressed at frame '
      : 'Preview at frame '
    note(
      label +
        frame +
        ' · ' +
        impact.channels.length +
        ' channels · ' +
        impact.verifiedFrames +
        ' frames checked · Suppressed blinks · ' +
        impact.suppressed.length,
    )
  }
  function overlay() {
    node('ghost').hidden = false
    node('ghost').style.opacity = index && field('onion').checked ? '.32' : '0'
  }
  async function preview(at?: number) {
    const base = current()
    if (!draft || !base) return
    pause()
    clear()
    const token = ticket
    try {
      const result = compilePerformance(base, draft, sequence())
      const start = result.impact.range[0]!
      const time = (i: number) => start + result.sheet.beats[i]!.frame
      const frame = at === undefined ? time(index) : start + at
      node('images').style.aspectRatio = base.width + '/' + base.height
      overlay()
      for (const host of index ? ['pose', 'ghost'] : ['pose']) {
        const view = await createFilm(
          node(host),
          { ...result.film, audio: undefined },
          { observeVisibility: false },
        )
        if (token !== ticket) {
          view.destroy()
          return
        }
        mounted.push(view)
        await view.seek((host === 'pose' ? frame : time(index - 1)) / base.fps)
        if (token !== ticket || base !== current()) return
        if (view.diagnostics.length) throw Error(view.diagnostics[0]!.message)
      }
      pending = { ...result, base, frame }
      field('scrub').max = String(result.impact.verifiedFrames - 1)
      field('scrub').valueAsNumber = frame - start
      field('scrub').disabled = false
      node('time').textContent = String(frame - start)
      button('apply').disabled = false
      previewStatus(frame - start)
    } catch (e) {
      if (token === ticket) {
        clear()
        note(e)
      }
    }
  }
  function open(raw: unknown, embedded = false) {
    const parsed = actingSheet.parse(raw)
    if (parsed.filmId !== current()?.id)
      throw Error('Select the matching film first')
    clear()
    draft = parsed
    blinkIndex = 0
    for (const id of ['events', 'eyes', 'timeline'])
      node(id).hidden = parsed.compiler === 1
    options(
      'face',
      Object.keys(expressions).filter(
        (name) => parsed.compiler !== 1 || !['sad', 'tired'].includes(name),
      ),
    )
    if (embedded) accepted = structuredClone(parsed)
    index = parsed.beats.findIndex((b) => b.recognition)
    if (index < 0) index = 0
    options(
      'gaze',
      parsed.targets.map((t) => t.id),
    )
    options(
      'view',
      parsed.profile.controls.views.map((v) => v.name),
    )
    node('name').textContent =
      parsed.profile.id + ' · ' + parsed.beats.length + ' poses'
    node('editor').hidden = false
    show()
    if (panel.open) void preview()
  }
  panel.ontoggle = () => {
    if (panel.open && draft && !pending) void preview()
  }
  field('open').onchange = async () => {
    const file = field('open').files?.[0],
      base = current()
    if (!file) return
    try {
      const value = JSON.parse(await file.text())
      if (base === current()) open(value)
    } catch (e) {
      clear()
      note(e)
    }
    field('open').value = ''
  }
  async function apply(undo: boolean) {
    const base = current(),
      item = undo ? history.at(-1) : pending
    if (!base || !item || (!undo && pending?.base !== base)) return
    const frame = pending?.frame ?? 0
    const previous = { film: base, sheet: accepted }
    clear()
    button('undo').disabled = true
    const token = ticket
    try {
      await publish(item.film, frame)
      if (ticket !== token) return
      if (undo) history.pop()
      else {
        history.push(previous)
        if (history.length > 8) history.shift()
      }
      if (item.sheet) open(item.sheet, true)
      else reset()
      note(
        undo
          ? 'Previous take restored'
          : 'Take applied. Save the film and acting sheet together.',
      )
    } catch (e) {
      if (token !== ticket) return
      await publish(base, frame)
      button('undo').disabled = !history.length
      note(e)
    }
  }
  for (const id of [
    'body',
    'face',
    'gaze',
    'view',
    'frame',
    'span',
    'head',
    'arms',
    'protect',
    'block',
  ])
    field(id).oninput = edit
  field('onion').onchange = overlay
  button('preview').onclick = () => void preview()
  button('apply').onclick = () => void apply(false).catch(note)
  button('undo').onclick = () => void apply(true).catch(note)
  button('save').onclick = () => {
    if (accepted) download(accepted.filmId + '.acting.json', accepted)
  }
  function verifyCut(film: FilmProject) {
    if (accepted) compilePerformance(film, accepted)
  }
  return { reset, open, verifyCut }
}
