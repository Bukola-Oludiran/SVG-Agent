import { compileSwim, type SwimPlan } from '../../src/motion/swim'
import {
  compileSecondary,
  type SecondaryPlan,
} from '../../src/motion/secondary'
import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
import { sanitizeSvg } from '../../src/motion/svg-import'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const source = JSON.parse(el('data').textContent!) as {
  old: StudioProject
  whale: StudioProject
  koi: StudioProject
  swim: SwimPlan
  transfer: SwimPlan
  wind: SecondaryPlan
}
let state = { stroke: 6, direction: 1, corrected: false }
const history: (typeof state)[] = []
let revised: StudioProject, swim: SwimPlan, wind: SecondaryPlan
const view = () => input('view').value
let playing = false,
  last = 0,
  frame = 0
const mount = (id: string, project: StudioProject) => {
  if (project.asset.kind !== 'svg') throw Error('Expected vector source')
  const root = el(id).shadowRoot ?? el(id).attachShadow({ mode: 'open' })
  root.innerHTML = sanitizeSvg(project.asset.source).source
  const svg = root.querySelector('svg')!
  svg.style.cssText =
    'display:block;width:100%;height:100%;transform-origin:0 0'
  const motion = compileMotion(project.motion)
  const renderer = svgRenderer(svg, project.asset, {
    referenceViewport: { width: 1920, height: 1440 },
  })
  return (time: number) => {
    const samples = motion.sample(time)
    renderer.render(samples)
    if (renderer.diagnostics.length)
      throw Error(renderer.diagnostics[0]!.message)
    const axis = (name: string) =>
      samples.find((s) => s.target === 'leviathan' && s.property === name)
        ?.value ?? 0
    const close = view() === 'lantern',
      tail = view() === 'tail'
    const k = close ? 3.1 : tail ? 2.25 : 1
    const x = tail ? 448 : 960,
      y = close ? 445 : 720
    svg.style.transform =
      k === 1
        ? 'none'
        : `translate(${50 - (100 * k * (x + axis('x'))) / 1920}%,${50 - (100 * k * (y - axis('y'))) / 1440}%) scale(${k})`
  }
}
let show: ((time: number) => void)[] = []
function seek(t: number) {
  input('time').value = String(t)
  el('clock').textContent = t.toFixed(2) + ' / 6.00 s'
  for (const draw of show) draw(t)
}
function update() {
  const whale = structuredClone(source.swim)
  whale.recipe.amplitude = state.stroke
  if (state.corrected)
    whale.corrections.push({
      joint: 'tail',
      time: 1.5,
      radius: 0.5,
      degrees: -2,
    })
  wind = structuredClone(source.wind)
  for (const key of wind.wind.keys) key.value *= state.direction
  const base = compileSwim(source.whale, whale, 'stroke').project
  const draft = compileSecondary(base, wind).project
  const fish = view() === 'koi',
    close = view() === 'lantern'
  swim = fish ? { ...whale, body: source.transfer.body } : whale
  revised = fish ? compileSwim(source.koi, swim, 'stroke').project : draft
  let reference = source.old
  if (close)
    reference = compileSecondary(base, {
      ...wind,
      wind: { ...wind.wind, keys: [{ time: 0, value: 0 }] },
    }).project
  if (fish) reference = draft
  show = [mount('before', reference), mount('after', revised)]
  el('left').textContent = fish
    ? 'Whale · same stroke'
    : close
      ? 'Still air · gravity and inertia'
      : 'Original · rigid tail'
  el('right').textContent = fish
    ? 'Koi · transferred stroke'
    : close
      ? 'Wind · lanterns and tassels'
      : 'Revised · weighted tail'
  el('note').textContent = fish
    ? 'The two rigs use different bones. Both use the same named stroke and travel keys.'
    : close
      ? 'Both temples follow the same banking track. The right lanterns also respond to wind.'
      : 'The original uses the catalog tail rotation. The revised tail shares a curve with the body. Both follow the same travel keys.'
  input('stroke').value = String(state.stroke)
  el('angle').textContent = state.stroke + '°'
  el('status').textContent =
    (state.direction > 0 ? 'Original wind' : 'Reversed wind') +
    '  ·  ' +
    (state.corrected ? 'Tail correction applied' : 'Base stroke')
  input('save-wind').disabled = fish
  input('undo').disabled = history.length === 0
  input('adjust').disabled = state.corrected
  seek(Number(input('time').value))
}
function change(patch: Partial<typeof state>) {
  history.push(state)
  state = { ...state, ...patch }
  try {
    update()
  } catch (err) {
    state = history.pop()!
    update()
    el('status').textContent = String(err)
  }
}
function pause() {
  cancelAnimationFrame(frame)
  playing = false
  el('play').textContent = 'Play'
}
function tick(now: number) {
  if (!playing) return
  const t = Number(input('time').value) + (now - last) / 1000
  last = now
  seek(Math.min(t, 6))
  if (t >= 6) pause()
  else frame = requestAnimationFrame(tick)
}
el('play').onclick = () => {
  if (playing) return pause()
  if (input('time').value === '6') seek(0)
  playing = true
  el('play').textContent = 'Pause'
  last = performance.now()
  frame = requestAnimationFrame(tick)
}
input('time').oninput = () => {
  pause()
  seek(Number(input('time').value))
}
input('view').onchange = update
input('stroke').oninput = () => {
  el('angle').textContent = input('stroke').value + '°'
}
input('stroke').onchange = () =>
  change({ stroke: Number(input('stroke').value) })
el('wind').onclick = () => {
  pause()
  input('view').value = 'lantern'
  input('time').value = '1.5'
  change({ direction: -state.direction })
}
el('adjust').onclick = () => {
  pause()
  input('view').value = 'tail'
  input('time').value = '1.5'
  change({ corrected: true })
}
el('undo').onclick = () => {
  if (history.length) {
    state = history.pop()!
    update()
  }
}
function save(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
el('project').onclick = () => save('revised.project', revised)
el('plans').onclick = () => save('stroke.swim', swim)
el('save-wind').onclick = () => save('wind.secondary', wind)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
window.addEventListener('resize', () => {
  pause()
  update()
})
update()
