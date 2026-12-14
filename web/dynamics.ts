import {
  compileDynamics,
  reviseDynamics,
  dynamicsSchema,
  type DynamicsBake,
  type DynamicsRecipe,
} from '../src/motion/secondary'
import { forceAt, hz, pinAt, tick } from '../src/motion/dynamics/recipe'
import type { StudioProject } from '../src/motion/types'

export function dynamicsPanel(host: {
  project: () => StudioProject | undefined
  time: () => number
  preview: (motion?: StudioProject['motion']) => void
  save: (name: string, value: unknown) => void
  apply: (project: StudioProject, recipe: DynamicsRecipe) => Promise<void>
}) {
  const panel = document.querySelector<HTMLDetailsElement>('#dynamics')!
  const ui = <T extends HTMLElement = HTMLInputElement>(name: string) =>
    panel.querySelector<T>('#dyn-' + name)!
  const chain = ui<HTMLSelectElement>('chain'),
    gust = ui<HTMLSelectElement>('gust')
  const message = ui('message'),
    canvas = ui<HTMLCanvasElement>('plot')
  let recipe: DynamicsRecipe | undefined, previous: DynamicsBake | undefined
  let priorMotion: StudioProject['motion'] | undefined
  const compare = ui<HTMLButtonElement>('compare')
  function showComparison(active: boolean) {
    compare.setAttribute('aria-pressed', String(active))
    compare.textContent = active ? 'Show current bake' : 'Show previous bake'
    host.preview(active ? priorMotion : undefined)
  }
  compare.onclick = () =>
    showComparison(compare.getAttribute('aria-pressed') !== 'true')
  function populate() {
    ui('controls').hidden = !recipe
    if (!recipe) return
    for (const [menu, labels] of [
      [chain, recipe.chains.map((c) => c.targets[0]!)],
      [gust, recipe.gusts.map((g) => g.start + '–' + g.end + ' s')],
    ] as const) {
      const index = menu.selectedIndex
      menu.replaceChildren(...labels.map((label) => new Option(label)))
      menu.selectedIndex = index >= 0 && index < labels.length ? index : 0
    }
    ui('pins').hidden = !recipe.chains.length
    ui('wind').hidden = !recipe.gusts.length
    fields()
  }
  function fields() {
    if (!recipe) return
    const c = recipe.chains[chain.selectedIndex],
      g = recipe.gusts[gust.selectedIndex]
    const frame = Math.min(tick(recipe.duration), tick(host.time()))
    if (c) {
      const [x, y] = pinAt(c, frame / hz)
      ui('x').value = String(x)
      ui('y').value = String(y)
    }
    if (g) {
      ui('fx').value = String(g.force[0])
      ui('fy').value = String(g.force[1])
    }
    preview()
  }
  function draft(pin: boolean) {
    const next = structuredClone(recipe!)
    const g = next.gusts[gust.selectedIndex]
    if (g) g.force = [ui('fx').valueAsNumber, ui('fy').valueAsNumber]
    const c = next.chains[chain.selectedIndex]
    if (pin && c) {
      const time = tick(host.time()) / hz
      if (!c.pins.length && time > 0)
        c.pins.push({ time: 0, point: c.rest[0]! })
      c.pins = c.pins.filter((p) => tick(p.time) !== tick(time))
      c.pins.push({
        time,
        point: [ui('x').valueAsNumber, ui('y').valueAsNumber],
      })
      c.pins.sort((a, b) => a.time - b.time)
    }
    return next
  }
  // Preview the force field only. No simulation or project changes while dragging.
  function preview() {
    if (!recipe) return
    const next = draft(false)
    const ctx = canvas.getContext('2d')!
    const datasets = [previous?.recipe ?? recipe, next].map((r) =>
      Array.from({ length: 181 }, (_, i) =>
        forceAt(r, Math.round((i * tick(r.duration)) / 180)),
      ),
    )
    const peak = Math.max(
      1,
      ...datasets.flat().flatMap((a) => [Math.abs(a.x), Math.abs(a.y)]),
    )
    ctx.clearRect(0, 0, 180, 70)
    ctx.fillStyle = '#51607b'
    ctx.fillRect(0, 34, 180, 1)
    for (const [j, values] of datasets.entries())
      for (const axis of ['x', 'y'] as const) {
        ctx.strokeStyle = j ? (axis === 'x' ? '#80e8c6' : '#fac87e') : '#9da6bd'
        ctx.lineWidth = j ? 1.5 : 3
        ctx.beginPath()
        values.forEach((a, i) => ctx.lineTo(i, 34 - (31 * a[axis]) / peak))
        ctx.stroke()
      }
  }
  chain.onchange = gust.onchange = fields
  ui('fx').oninput = ui('fy').oninput = preview
  ui('read').onclick = fields
  ui('file').onchange = async () => {
    const file = ui('file').files?.[0]
    ui('file').value = ''
    if (!file) return
    const project = host.project()
    try {
      const plan = dynamicsSchema.parse(JSON.parse(await file.text()))
      if (project !== host.project()) return
      if (compare.getAttribute('aria-pressed') === 'true') showComparison(false)
      recipe = plan
      populate()
      message.textContent = 'Review the wind, then bake.'
    } catch (e) {
      message.textContent = 'Kept the current bake. ' + String(e)
    }
  }
  ui('save').onclick = () => host.save('motion.dynamics.json', recipe)
  async function bake(pin: boolean) {
    try {
      const project = host.project()!
      if (compare.getAttribute('aria-pressed') === 'true') showComparison(false)
      const old = previous
      const result = old
        ? reviseDynamics(project, draft(pin), old)
        : { bake: compileDynamics(project, draft(pin)), warning: null }
      if (result.warning) {
        message.textContent = result.warning
        return
      }
      const next = result.bake
      const { keys, rawKeys, solverMs, computedTicks } = next.report
      const comparison = old ? ' · previous ' + old.report.keys + ' keys' : ''
      await host.apply(next.project, next.recipe)
      priorMotion = project.motion.tracks.some((t) =>
        t.id.startsWith('dynamics:'),
      )
        ? project.motion
        : undefined
      compare.hidden = !priorMotion
      previous = next
      message.textContent =
        rawKeys +
        ' → ' +
        keys +
        ' keys' +
        comparison +
        ' · ' +
        computedTicks +
        ' ticks · ' +
        solverMs.toFixed(1) +
        ' ms'
    } catch (e) {
      message.textContent = 'Kept the current bake. ' + String(e)
    }
  }
  ui('bake').onclick = () => bake(false)
  ui('pin').onclick = () => bake(true)
  return {
    get recipe() {
      return recipe
    },
    set(plan?: DynamicsRecipe, reset = false) {
      recipe = plan
      if (reset) {
        previous = undefined
        priorMotion = undefined
        compare.hidden = true
      }
      message.textContent = ''
      populate()
    },
    refresh() {
      if (compare.getAttribute('aria-pressed') === 'true') showComparison(false)
      panel.hidden = host.project()?.asset.kind !== 'svg'
    },
  }
}
