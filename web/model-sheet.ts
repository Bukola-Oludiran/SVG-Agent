import {
  bakeTurn,
  facings,
  inspectModelSheet,
  parseModelSheet,
  parseTurnPlan,
  type Facing,
  type ModelSheet,
  type TurnPlan,
} from '../src/characters/model-sheet'
import type { StudioProject } from '../src/motion/core'
import { sanitizeSvg } from '../src/motion/svg-import'
import { fingerprint } from '../src/film/continuity/schema'

// The SVG importer adds IDs to unnamed parts. A pin on the original file
// may follow this normalization only while the live drawing still matches.
function bindSheet(base: StudioProject, input: unknown) {
  const sheet = parseModelSheet(input)
  if (
    base.asset.kind === 'svg' &&
    base.source.kind === 'svg' &&
    sheet.artHash &&
    sheet.artHash === fingerprint(base.source.text)
  ) {
    const clean = sanitizeSvg(base.source.text)
    if (!clean.warnings.length && clean.source === base.asset.source)
      sheet.artHash = fingerprint(clean.source)
  }
  return inspectModelSheet(base, sheet)
}

type State = { sheet?: ModelSheet; plan?: TurnPlan; applied?: boolean }
const compass: Record<Facing, string> = {
  'back-left': '↖',
  back: '↑',
  'back-right': '↗',
  left: '←',
  right: '→',
  'front-left': '↙',
  front: '↓',
  'front-right': '↘',
}
function label(name: Facing) {
  return name[0]!.toUpperCase() + name.slice(1).replace('-', ' ')
}

export function modelSheetPanel(host: {
  project: () => StudioProject | undefined
  time: () => number
  preview: (motion?: StudioProject['motion'], time?: number) => void
  apply: (project: StudioProject) => Promise<void>
  save: (file: string, data: unknown) => void
}) {
  const panel = document.querySelector<HTMLDetailsElement>('#model-sheet')!
  const ui = <T extends HTMLElement = HTMLButtonElement>(id: string) =>
    panel.querySelector<T>('#model-' + id)!
  const cue = ui<HTMLSelectElement>('cue')
  const frame = ui<HTMLInputElement>('frame')
  const facing = ui<HTMLSelectElement>('facing')
  const message = ui('report')
  let state: State = {}
  let active: Facing | 'turn' | undefined
  let pending = 0
  let dirty = false

  const buttons = (Object.keys(compass) as Facing[]).map((name) => {
    const button = document.createElement('button')
    button.textContent = compass[name]
    button.setAttribute('aria-label', label(name))
    button.onclick = () => preview(name)
    ui('angles').append(button)
    return { name, button }
  })

  function report(text: string, error = false) {
    message.textContent = text
    message.toggleAttribute('data-error', error)
  }

  function controls() {
    ui('cancel').hidden = !active
    ui('save').hidden = !state.plan
    ui('save').disabled = dirty
    ui('apply').disabled = !state.plan || dirty || active !== 'turn'
    ui('view').textContent =
      active && active !== 'turn'
        ? label(active) + ' · single view'
        : 'Select an arrow to inspect a view.'
    for (const { name, button } of buttons)
      button.setAttribute('aria-pressed', String(name === active))
  }

  function fields() {
    const key = state.plan?.cues[cue.selectedIndex]
    if (!key) return
    frame.value = String(key.frame)
    frame.max = String(state.plan!.frames - 1)
    frame.disabled = cue.selectedIndex === 0
    facing.value = key.view
    dirty = false
  }

  function populate(index = 0) {
    const { sheet, plan, applied } = state
    ui('info').hidden = !sheet
    ui('tools').hidden = !!applied
    ui('editor').hidden = !plan
    if (sheet) {
      const first = sheet.views[0]!
      ui('name').textContent =
        sheet.id +
        ' · ' +
        sheet.costume +
        '\n' +
        first.joints.length +
        (first.joints.length === 1 ? ' joint · ' : ' joints · ') +
        first.sockets.length +
        (first.sockets.length === 1 ? ' socket' : ' sockets')
      ui('bindings').textContent = first.joints
        .map((j) => j.name + (j.parent ? ' ← ' + j.parent : ' · root'))
        .concat(first.sockets.map((s) => s.name + ' on ' + s.joint))
        .join('\n')
      const available = new Set(sheet.views.map((v) => v.name))
      ui('count').textContent = available.size + '/' + facings.length
      for (const { name, button } of buttons) {
        button.disabled = !available.has(name)
        button.title = label(name) + (button.disabled ? ' · no drawing' : '')
      }
      facing.replaceChildren(
        ...facings
          .filter((f) => available.has(f))
          .map((f) => new Option(label(f), f)),
      )
    }
    if (plan) {
      cue.replaceChildren(
        ...plan.cues.map((c) => new Option(c.frame + ' · ' + label(c.view))),
      )
      cue.selectedIndex = index
      fields()
    }
    controls()
  }

  function stop() {
    if (active) host.preview()
    active = undefined
    controls()
  }

  function error(e: unknown) {
    stop()
    report(e instanceof Error ? e.message : String(e), true)
  }

  // Single-view previews keep the full motion channels. They are never
  // written to the editable plan, even when the user downloads it.
  function preview(which: Facing | 'turn', jump = false, plan = state.plan) {
    const { sheet } = state
    const base = host.project()
    if (!sheet || !base || state.applied) return
    try {
      const draft =
        which === 'turn'
          ? structuredClone(plan!)
          : {
              version: 1,
              model: sheet.id,
              fps: 24,
              frames: 24,
              channels: [],
              ...plan,
              cues: [{ frame: 0, view: which }],
            }
      const index = state.plan ? cue.selectedIndex : 0
      if (which === 'turn' && dirty) {
        draft.cues[index] = {
          frame: frame.valueAsNumber,
          view: facing.value as Facing,
        }
        jump = true
      }
      const next = parseTurnPlan(draft)
      const { project } = bakeTurn(base, sheet, next)
      const time = jump ? next.cues[index]!.frame / next.fps : host.time()
      host.preview(project.motion, Math.min(time, (next.frames - 1) / next.fps))
      active = which
      if (which === 'turn') {
        state.plan = next
        populate(index)
        report(
          next.frames +
            ' frames · ' +
            next.fps +
            ' fps · ' +
            next.cues.length +
            ' cues. Preview only.',
        )
      } else {
        controls()
        report(
          plan
            ? 'Preview the turn to restore the view changes.'
            : 'Load a turn plan to animate this model.',
        )
      }
    } catch (e) {
      error(e)
    }
  }

  function load(button: string, input: string) {
    const picker = ui<HTMLInputElement>(input)
    ui(button).onclick = () => picker.click()
    picker.onchange = async () => {
      const file = picker.files?.[0],
        base = host.project()
      picker.value = ''
      if (!file || !base) return
      const token = ++pending
      stop()
      state = input === 'file' ? {} : { sheet: state.sheet }
      dirty = false
      populate()
      report('Checking ' + file.name)
      try {
        const contents = await file.text()
        if (token !== pending || base !== host.project()) return
        const value = JSON.parse(contents)
        if (input === 'file') {
          const { sheet, missing } = bindSheet(base, value)
          state = { sheet }
          populate()
          report(
            missing.length
              ? 'Missing drawings · ' + missing.map(label).join(', ')
              : 'All eight views are available.',
          )
        } else {
          preview('turn', true, parseTurnPlan(value))
        }
      } catch (e) {
        if (token === pending && base === host.project()) error(e)
      }
    }
  }

  load('open', 'file')
  load('load', 'turn')
  frame.oninput = facing.onchange = () => {
    dirty = true
    stop()
    report('Preview this edit before applying or saving.')
  }
  cue.onchange = () => {
    fields()
    preview('turn', true)
  }
  ui('preview').onclick = () => preview('turn')
  ui('cancel').onclick = () => {
    stop()
    report('Preview cleared. The project is unchanged.')
  }
  ui('apply').onclick = async () => {
    const base = host.project()
    if (!base || !state.plan || active !== 'turn' || dirty) return
    try {
      const next = bakeTurn(base, state.sheet, state.plan)
      await host.apply(next.project)
    } catch (e) {
      error(e)
    }
  }
  ui('save').onclick = () => host.save('character.turn.json', state.plan)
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
      active = undefined
      dirty = false
      populate()
      report(saved.applied ? 'Turn applied. Undo to revise the cues.' : '')
    },
    refresh() {
      const asset = host.project()?.asset
      panel.hidden = asset?.kind !== 'svg' || !!asset.pathRig
      if (active) {
        active = undefined
        report(
          state.plan
            ? 'Preview ended. Preview the turn again before applying.'
            : 'Preview ended.',
        )
      }
      controls()
    },
  }
}
