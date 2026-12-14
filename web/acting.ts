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
  options('face', Object.keys(expressions))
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
    clear()
    strip()
    note('Draft edited. Preview the pose before applying.')
  }
  function overlay() {
    node('ghost').hidden = false
    node('ghost').style.opacity = index && field('onion').checked ? '.32' : '0'
  }
  async function preview() {
    const base = current()
    if (!draft || !base) return
    pause()
    clear()
    const token = ticket
    try {
      const result = compilePerformance(base, draft, sequence())
      const start = result.impact.range[0]!
      const time = (i: number) => start + result.sheet.beats[i]!.frame
      const frame = time(index)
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
        await view.seek(time(host === 'pose' ? index : index - 1) / base.fps)
        if (token !== ticket || base !== current()) return
        if (view.diagnostics.length) throw Error(view.diagnostics[0]!.message)
      }
      pending = { ...result, base, frame }
      button('apply').disabled = false
      note(
        'Preview at frame ' +
          frame +
          ' · ' +
          result.impact.channels.length +
          ' channels · ' +
          result.impact.verifiedFrames +
          ' frames checked · ' +
          'Suppressed blinks · ' +
          result.impact.suppressed.length,
      )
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
