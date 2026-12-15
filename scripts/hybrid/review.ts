import { compileMotion } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
import { cameraRevision } from '../../src/spatial/hybrid'
import { compose, type Setup } from './compose'

const el = (id: string) => document.getElementById(id)!
const control = (id: string) => el(id) as HTMLInputElement
const { input, audio } = JSON.parse(el('data').textContent!) as {
  input: Setup
  audio: string
}
const sound = new Audio('data:audio/wav;base64,' + audio)
const { frames, fps } = input.plan
let scene = compose(input)
const initial = scene.projection
const seek = control('seek'),
  truck = control('truck'),
  key = el('key') as HTMLSelectElement
seek.max = String(frames - 1)
el('rate').textContent = frames + ' frames · ' + fps + ' fps · 1×'
const { asset } = scene.project
if (asset.kind !== 'svg') throw Error('Expected SVG')
el('stage').innerHTML = asset.source
const svg = el('stage').querySelector('svg')!
const mount = (s: typeof scene) => {
  if (s.project.asset.kind !== 'svg') throw Error('Expected SVG')
  return svgRenderer(svg, s.project.asset)
}
let player = mount(scene),
  clock = compileMotion(scene.project.motion)
let f = 0,
  task = 0
function draw(n: number) {
  f = Math.max(0, Math.min(frames - 1, n))
  seek.value = String(f)
  player.render(clock.sample(f / fps))
  el('time').textContent = 'F ' + String(f).padStart(3, '0')
  for (const l of scene.projection.set.layers) {
    const gate = l.id === 'gate' || l.id.startsWith('brace-')
    const node = svg.getElementById(l.id) as SVGGElement
    node.style.display = control(gate ? 'gate' : 'counter').checked
      ? ''
      : 'none'
  }
  for (const p of svg.querySelectorAll<SVGElement>('[data-set-effect]'))
    p.style.display = control('fx').checked ? '' : 'none'
}
function stop() {
  sound.pause()
  cancelAnimationFrame(task)
  el('play').textContent = 'Play'
}
function jump(n: number) {
  stop()
  draw(n)
}
function tick() {
  if (sound.ended) {
    jump(frames - 1)
    return
  }
  const next = Math.floor(sound.currentTime * fps)
  if (next !== f) draw(next)
  task = requestAnimationFrame(tick)
}
el('play').onclick = () => {
  if (!sound.paused) return stop()
  if (f === frames - 1) draw(0)
  sound.currentTime = f / fps
  el('play').textContent = 'Pause'
  sound.play().catch((e) => {
    stop()
    el('status').textContent = String(e)
  })
  tick()
}
seek.oninput = () => jump(Number(seek.value))
for (const id of ['gate', 'counter', 'fx']) control(id).onchange = () => draw(f)
for (const [frame, name] of [
  [0, 'Wide'],
  [86, 'Step'],
  [122, 'Turn'],
  [140, 'Shared grip'],
  [155, 'Release'],
  [184, 'Reply'],
] as const) {
  const b = document.createElement('button')
  b.textContent = name
  b.onclick = () => jump(frame)
  el('beats').append(b)
}
input.stage.camera.forEach(({ frame }, i) =>
  key.add(new Option('Frame ' + frame, String(i))),
)
key.selectedIndex = Math.min(3, key.length - 1)
truck.oninput = () => {
  el('offset').textContent = truck.value
}
function refresh() {
  const i = key.selectedIndex
  truck.value = String(
    scene.stage.camera[i]!.position[0] - input.stage.camera[i]!.position[0],
  )
  el('offset').textContent = truck.value
}
key.onchange = () => {
  refresh()
  jump(scene.stage.camera[key.selectedIndex]!.frame)
}
function rebuild(reset: boolean) {
  stop()
  const i = key.selectedIndex
  const stage = structuredClone(reset ? input.stage : scene.stage)
  if (!reset)
    stage.camera[i]!.position[0] =
      input.stage.camera[i]!.position[0] + Number(truck.value)
  try {
    const next = compose({ ...input, stage })
    const delta = cameraRevision(initial, next.projection)
    const timeline = compileMotion(next.project.motion)
    player.destroy()
    scene = next
    player = mount(next)
    clock = timeline
    refresh()
    draw(reset ? f : stage.camera[i]!.frame)
    el('status').textContent = delta.ranges.length
      ? 'Rebuilt frames ' +
        delta.ranges.map((r) => r.first + '–' + r.last).join(', ') +
        '. Reprojected cast, grips, props, shadows, backdrop, set, lights and masks. Audio unchanged.'
      : 'Original camera'
  } catch (e) {
    el('status').textContent = String(e)
  }
}
el('apply').onclick = () => rebuild(false)
el('reset').onclick = () => rebuild(true)
el('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(scene.stage.camera, null, 2)], {
      type: 'application/json',
    }),
  )
  a.download = 'camera.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 3000)
}
window.onkeydown = (e) => {
  if (
    e.target instanceof HTMLInputElement ||
    e.target instanceof HTMLSelectElement
  )
    return
  if (e.code === 'Space') {
    e.preventDefault()
    el('play').click()
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    jump(f + (e.key === 'ArrowRight' ? 1 : -1))
  }
}
window.onresize = () => {
  player.restore()
  player.resize?.()
  draw(f)
}
draw(0)
