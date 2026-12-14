import {
  bakeFace,
  controls,
  expressions,
  inspectFaceRig,
  parseFaceRig,
  parseFaceTake,
  type FaceRig,
  type FaceTake,
} from '../src/characters/face'
import { fingerprint } from '../src/film/continuity/schema'
import { sampleTrack, type StudioProject } from '../src/motion/core'
import { sanitizeSvg } from '../src/motion/svg-import'

type State = { rig?: FaceRig; take?: FaceTake; applied?: boolean }
const labels: Record<(typeof controls)[number], string> = {
  gazeX: 'Gaze X',
  gazeY: 'Gaze Y',
  lidL: 'Left lid',
  lidR: 'Right lid',
  browL: 'Left brow',
  browR: 'Right brow',
  tiltL: 'Left tilt',
  tiltR: 'Right tilt',
  cheekL: 'Left cheek',
  cheekR: 'Right cheek',
  jaw: 'Jaw',
  stretch: 'Stretch',
}
const label = (value: string) => value[0]!.toUpperCase() + value.slice(1)

// Even a baked turn project goes through the Studio SVG importer. Accept
// added part IDs only if both the original pin and sanitized drawing match.
function bind(base: StudioProject, value: unknown) {
  const rig = parseFaceRig(value)
  if (
    base.asset.kind === 'svg' &&
    base.source.kind === 'svg' &&
    rig.artHash === fingerprint(base.source.text)
  ) {
    const clean = sanitizeSvg(base.source.text)
    if (!clean.warnings.length && clean.source === base.asset.source)
      rig.artHash = fingerprint(clean.source)
  }
  return inspectFaceRig(base, rig).rig
}

export function facePanel(host: {
  project: () => StudioProject | undefined
  time: () => number
  preview: (motion?: StudioProject['motion'], seconds?: number) => void
  apply: (project: StudioProject) => Promise<void>
  save: (file: string, value: unknown) => void
}) {
  const panel = document.querySelector<HTMLDetailsElement>('#face-panel')!
  const ui = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    panel.querySelector<T>('#face-' + id)!
  const keys = ui<HTMLSelectElement>('key'),
    expression = ui<HTMLSelectElement>('expression')
  const strength = ui<HTMLInputElement>('strength'),
    frame = ui<HTMLInputElement>('frame')
  const drawing = ui<HTMLSelectElement>('drawing')
  const fine = controls.map((name) => {
    const row = document.createElement('label'),
      input = document.createElement('input')
    input.type = 'number'
    input.id = 'face-' + name
    input.min =
      name === 'jaw' || name === 'lidL' || name === 'lidR' ? '0' : '-1'
    input.max = '1'
    input.step = '.05'
    input.placeholder = 'Auto'
    row.append(labels[name], input)
    ui('controls').append(row)
    return { name, input }
  })
  for (const name of expressions) expression.add(new Option(label(name), name))
  let state: State = {}
  let pending = 0
  let active = false
  let dirty = false
  let mouthChanged = false

  function report(text: string, error = false) {
    ui('report').textContent = text
    ui('report').toggleAttribute('data-error', error)
  }
  function buttons() {
    ui('apply').disabled = !active || dirty
    ui('cancel').hidden = !dirty && !active
    ui('cancel').textContent = dirty ? 'Discard edits' : 'Cancel preview'
    ui('save').disabled = dirty
    keys.disabled = dirty
    // Keep a requested one-frame substitution on its original frame.
    frame.disabled = ui('now').disabled = mouthChanged
  }
  function selectDrawing() {
    // Profiles can have their own replacement drawings. Select the bank
    // from the exposure at the requested edit frame, not the selected key.
    const { rig, take } = state
    const motion = host.project()?.motion
    const at = frame.valueAsNumber
    const view =
      take && motion && Number.isInteger(at) && frame.validity.valid
        ? rig?.views.find((v) => {
            const track = motion.tracks.find(
              (t) => t.target === v.target && t.property === 'visible',
            )
            return (
              track &&
              (sampleTrack(track, at / take.fps, motion.steps) ?? 0) >= 0.5
            )
          })
        : undefined
    drawing.replaceChildren(
      new Option('Use take', ''),
      ...(view?.mouth?.drawings ?? []).map(
        (d) => new Option(label(d.name), d.name),
      ),
    )
    drawing.disabled = !view?.mouth
    const current = state.take?.edits.find(
      (edit) => edit.frame === frame.valueAsNumber,
    )
    drawing.value = current?.drawing ?? ''
  }
  function showKey(index: number, at?: number) {
    const take = state.take!,
      key = take.keys[index]!
    keys.selectedIndex = index
    expression.value = key.expression
    strength.value = String(key.strength)
    for (const { name, input } of fine)
      input.value = String(key.controls?.[name] ?? '')
    frame.max = String(take.frames - 1)
    frame.value = String(at ?? key.frame)
    selectDrawing()
  }
  function populate(index = 0, at?: number) {
    const { rig, take } = state
    ui('info').textContent = rig
      ? rig.model + ' · ' + rig.costume
      : 'Open a turn project with facial artwork.'
    ui('tools').hidden = !!state.applied
    ui('load').hidden = !rig
    ui('editor').hidden = !take
    ui('save').hidden = !take
    if (take && rig) {
      keys.replaceChildren(
        ...take.keys.map(
          (k, i) =>
            new Option(k.frame + ' · ' + label(k.expression), String(i)),
        ),
      )
      ui('edits').textContent = take.edits
        .map((e) => e.frame + ' · ' + e.drawing)
        .join(' / ')
      showKey(index, at)
    }
    dirty = mouthChanged = false
    buttons()
  }
  function stop() {
    if (active) host.preview()
    active = false
    buttons()
  }
  function fail(error: unknown) {
    stop()
    report(error instanceof Error ? error.message : String(error), true)
  }
  function changed(mouth = false) {
    dirty = true
    mouthChanged ||= mouth
    stop()
    report('Preview the edit to check it before saving or applying.')
  }
  function preview(take: FaceTake, index: number, at?: number) {
    const base = host.project()
    if (!base || !state.rig || state.applied) return
    const { project } = bakeFace(base, state.rig, take)
    host.preview(project.motion, (at ?? take.keys[index]!.frame) / take.fps)
    state.take = take
    active = true
    populate(index, at)
    report(take.frames + ' frames · ' + take.fps + ' fps · Preview only.')
  }
  function load(name: 'rig' | 'take') {
    const input = ui<HTMLInputElement>(name)
    ui(name === 'rig' ? 'open' : 'load').onclick = () => input.click()
    input.onchange = async () => {
      const file = input.files?.[0],
        base = host.project()
      input.value = ''
      if (!file || !base || state.applied) return
      const token = ++pending
      stop()
      state = name === 'rig' ? {} : { rig: state.rig }
      populate()
      report('Checking ' + file.name)
      try {
        const text = await file.text()
        if (token !== pending || base !== host.project()) return
        const value: unknown = JSON.parse(text)
        if (name === 'rig') {
          state.rig = bind(base, value)
          populate()
          report('Rig checked. Load a facial take.')
        } else preview(parseFaceTake(value), 0)
      } catch (e) {
        if (token === pending && base === host.project()) fail(e)
      }
    }
  }
  load('rig')
  load('take')
  keys.onchange = () => {
    showKey(keys.selectedIndex)
    try {
      preview(state.take!, keys.selectedIndex)
    } catch (e) {
      fail(e)
    }
  }
  expression.onchange = strength.oninput = () => changed()
  for (const { input } of fine) input.oninput = () => changed()
  drawing.onchange = () => changed(true)
  frame.oninput = selectDrawing
  ui('now').onclick = () => {
    const take = state.take!
    frame.value = String(
      Math.min(take.frames - 1, Math.floor(host.time() * take.fps + 1e-8)),
    )
    selectDrawing()
  }
  ui('preview').onclick = () => {
    if (!state.take || state.applied) return
    try {
      const draft = structuredClone(state.take)
      const key = draft.keys[keys.selectedIndex]!
      key.expression = expression.value as typeof key.expression
      if (
        !Number.isFinite(strength.valueAsNumber) ||
        strength.valueAsNumber < 0 ||
        strength.valueAsNumber > 2
      )
        throw Error('Enter a strength from 0 to 2.')
      key.strength = strength.valueAsNumber
      const overrides: NonNullable<typeof key.controls> = {}
      for (const { name, input } of fine) {
        if (
          input.validity.badInput ||
          input.validity.rangeOverflow ||
          input.validity.rangeUnderflow
        )
          throw Error(
            labels[name] +
              ' must be between ' +
              input.min +
              ' and 1. Leave it blank to use the expression.',
          )
        if (input.value !== '') overrides[name] = input.valueAsNumber
      }
      if (Object.keys(overrides).length) key.controls = overrides
      else delete key.controls
      if (mouthChanged) {
        const f = frame.valueAsNumber
        if (!Number.isInteger(f) || f < 0 || f >= draft.frames)
          throw Error('Choose a frame inside the take.')
        draft.edits = draft.edits.filter((e) => e.frame !== f)
        if (drawing.value)
          draft.edits.push({ frame: f, drawing: drawing.value })
        draft.edits.sort((a, b) => a.frame - b.frame)
      }
      preview(
        parseFaceTake(draft),
        keys.selectedIndex,
        mouthChanged ? frame.valueAsNumber : undefined,
      )
    } catch (e) {
      fail(e)
    }
  }
  ui('cancel').onclick = () => {
    stop()
    populate(keys.selectedIndex)
    report('Preview cleared. The project is unchanged.')
  }
  ui('save').onclick = () => host.save('character.take.json', state.take)
  ui('apply').onclick = async () => {
    const base = host.project()
    if (!base || !active || dirty || !state.rig || !state.take) return
    try {
      const next = bakeFace(base, state.rig, state.take)
      await host.apply(next.project)
    } catch (e) {
      fail(e)
    }
  }
  panel.ontoggle = () => {
    if (!panel.open && active) ui('cancel').click()
  }
  return {
    get state() {
      return state
    },
    set(saved: State = {}) {
      ++pending
      state = saved
      active = false
      populate()
      report(saved.applied ? 'Facial take applied. Undo to revise it.' : '')
    },
    refresh() {
      const asset = host.project()?.asset
      panel.hidden = asset?.kind !== 'svg' || !!asset.pathRig
      if (active) report('Preview the take again before applying.')
      active = false
      buttons()
    },
  }
}
