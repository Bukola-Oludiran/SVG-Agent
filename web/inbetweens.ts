import { inspectInterval, bakeInterval } from '../src/characters/inbetweens'
import {
  intervalSchema,
  spacingSchema,
  type PoseInterval,
} from '../src/characters/interval'
import type { StudioProject } from '../src/motion/core'

export function posePanel(host: {
  project: () => StudioProject | undefined
  time: () => number
  seek: (t: number) => void
  play: (until: number) => void
  preview: (motion?: StudioProject['motion']) => void
  apply: (project: StudioProject, plan: PoseInterval) => Promise<void>
  save: (name: string, value: unknown) => void
}) {
  const panel = document.querySelector<HTMLDetailsElement>('#poses')!
  const ui = <T extends HTMLElement = HTMLInputElement>(name: string) =>
    panel.querySelector<T>('#pose-' + name)!
  const menu = (name: string) => ui<HTMLSelectElement>(name)
  const message = ui('report')
  type Cache = ReturnType<typeof inspectInterval>['cache']
  let plan: PoseInterval | undefined,
    original: PoseInterval | undefined,
    active = 'a'
  let caches: Record<string, Cache> = {}
  const reportError = (e: unknown) => {
    message.textContent = String(e)
  }
  const current = () => spacingSchema.parse(menu(active).value)
  const range = (): [number, number] => [
    ui('from').valueAsNumber,
    ui('to').valueAsNumber,
  ]
  function fields() {
    const key = plan?.keys[Number(menu('key').value)]
    if (!key) return
    ui('frame').value = String(key.frame)
    ui('x').value = String(key.offset[0])
    ui('y').value = String(key.offset[1])
  }
  function populate() {
    ui('controls').hidden = !plan
    if (!plan) return
    const last = plan.keys.at(-1)!.frame
    ui('from').value = '0'
    ui('to').value = String(last)
    menu('a').value = plan.spacing
    menu('b').value = plan.spacing === 'late' ? 'early' : 'late'
    menu('key').replaceChildren(
      ...plan.keys.flatMap((k, i) =>
        k.kind === 'breakdown'
          ? [new Option('Frame ' + k.frame, String(i))]
          : [],
      ),
    )
    ui('breakdown').hidden = !menu('key').options.length
    fields()
  }
  // For the first partial bake preserve the loaded plan's straight timing
  // outside the selection, even when the draft moves a breakdown.
  function base() {
    const project = host.project()!
    const [start, end] = range()
    if (
      !original ||
      (!start && end === original.keys.at(-1)!.frame) ||
      project.motion.tracks.some((t) =>
        t.id.startsWith('pose:' + original!.id + ':'),
      )
    )
      return project
    return inspectInterval(project, original, { straight: true }).project
  }
  function preview(which = active, source = plan) {
    if (!source) return
    try {
      const next = spacingSchema.parse(menu(which).value)
      const result = inspectInterval(base(), source, {
        spacing: next,
        cache: caches[which],
        range: range(),
      })
      plan = result.plan
      caches[which] = result.cache
      active = which
      for (const letter of ['a', 'b'])
        ui('view-' + letter).setAttribute(
          'aria-pressed',
          String(active === letter),
        )
      if (ui('twos').checked) {
        for (const track of result.project.motion.tracks)
          track.steps = plan.fps / 2
      }
      host.preview(result.project.motion)
      host.seek(host.time())
      const { failures, corrected, maxError, rebuilt } = result.report
      message.textContent =
        active.toUpperCase() +
        ' · max contact ' +
        maxError.toFixed(3) +
        ' px · ' +
        corrected.length +
        ' frames corrected · ' +
        rebuilt.length +
        ' intervals rebuilt' +
        (failures.length
          ? ' · Unreachable ' +
            failures
              .map(
                (f) =>
                  f.limb + ' @ ' + f.frame + ' (' + f.error.toFixed(1) + ' px)',
              )
              .join(', ')
          : '')
      return true
    } catch (e) {
      reportError(e)
      return false
    }
  }
  for (const k of ['a', 'b']) {
    menu(k).replaceChildren(...spacingSchema.options.map((s) => new Option(s)))
    ui('view-' + k).onclick = () => preview(k)
    menu(k).onchange = () => preview(k)
  }
  ui('file').onchange = async () => {
    const file = ui('file').files?.[0],
      project = host.project()
    ui('file').value = ''
    if (!file) return
    try {
      const source = intervalSchema.parse(JSON.parse(await file.text()))
      if (project !== host.project()) return
      inspectInterval(project!, source)
      plan = original = source
      caches = {}
      populate()
      preview('a')
    } catch (e) {
      reportError(e)
    }
  }
  menu('key').onchange = fields
  ui('move').onclick = () => {
    const draft = structuredClone(plan!)
    const key = draft.keys[Number(menu('key').value)]!
    key.frame = ui('frame').valueAsNumber
    key.offset = [ui('x').valueAsNumber, ui('y').valueAsNumber]
    preview(active, draft)
    menu('key').selectedOptions[0]!.textContent =
      'Frame ' + plan!.keys[Number(menu('key').value)]!.frame
  }
  ui('step').onclick = () => {
    const [a, b] = range(),
      f = Math.round(host.time() * plan!.fps)
    host.seek((f >= b || f < a ? a : f + 1) / plan!.fps)
  }
  ui('play').onclick = () => {
    if (preview()) {
      host.seek(range()[0] / plan!.fps)
      host.play(range()[1] / plan!.fps)
    }
  }
  for (const k of ['from', 'to', 'twos']) ui(k).onchange = () => preview()
  ui('accept').onclick = async () => {
    try {
      const next = { ...plan!, spacing: current() }
      const baked = bakeInterval(base(), next, {
        cache: caches[active],
        range: range(),
      })
      await host.apply(baked.project, baked.plan)
      message.textContent =
        'Accepted frames ' +
        baked.report.range.join('–') +
        '. Undo restores the prior project.'
    } catch (e) {
      reportError(e)
    }
  }
  ui('original').onclick = () => {
    plan = original
    populate()
    host.preview()
    host.seek(host.time())
    message.textContent = 'Preview cleared. Original pose plan restored.'
  }
  ui('save').onclick = () =>
    host.save('motion.poses.json', { ...plan, spacing: current() })
  return {
    get state() {
      return { plan, original }
    },
    set(state?: { plan?: PoseInterval; original?: PoseInterval }) {
      plan = state?.plan
      original = state?.original
      caches = {}
      message.textContent = ''
      active = 'a'
      populate()
    },
    refresh() {
      panel.hidden = host.project()?.asset.kind !== 'svg'
    },
  }
}
