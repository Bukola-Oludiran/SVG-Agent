import type { BlenderCache } from '../../src/spatial/blender'
import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const { project, cache, audio } = JSON.parse(el('data').textContent!) as {
  project: StudioProject
  cache: BlenderCache
  audio: string
}
if (project.asset.kind !== 'svg') throw Error('Expected SVG')
el('stage').innerHTML = project.asset.source
const svg = el('stage').querySelector('svg')!
const player = svgRenderer(svg, project.asset)
const clock = compileMotion(project.motion),
  sound = new Audio('data:audio/wav;base64,' + audio)
const ctx = (el('overlay') as HTMLCanvasElement).getContext('2d')!
const seek = input('seek'),
  sign = input('obstacle'),
  guide = input('guide')
const holder = svg.querySelector<SVGGElement>('#medallion')!
const wrist = svg.querySelector<SVGGElement>('#hand')!
const index = cache.points.findIndex((p) => p.id === 'handle')
const path = cache.rows.map((r) => r.samples[index]!)
const { frames, fps } = cache.meta
let f = 0,
  task = 0
el('version').textContent = 'Blender ' + cache.blender + ' · saved projection'
function draw(n: number) {
  f = Math.max(0, Math.min(frames - 1, n))
  seek.value = String(f)
  player.render(clock.sample(f / fps))
  holder.style.display = sign.checked ? '' : 'none'
  const lens = cache.rows[f]!.lens
  const {
    point: [x, y],
    depth,
    hit,
  } = path[f]!
  const origin = DOMMatrix.fromMatrix(svg.getScreenCTM()!)
  const pos = origin
    .inverse()
    .multiply(wrist.getScreenCTM()!)
    .transformPoint({ x: 876, y: 350 })
  const p = origin.transformPoint({ x, y })
  // This uses the mounted shapes, independent of the exported ray result.
  const covered =
    sign.checked &&
    Array.from(
      holder.querySelectorAll<SVGGeometryElement>(
        'path,circle,rect,ellipse,polyline',
      ),
    ).some((shape) => {
      const local = p.matrixTransform(shape.getScreenCTM()!.inverse())
      return (
        (getComputedStyle(shape).fill !== 'none' &&
          shape.isPointInFill(local)) ||
        (getComputedStyle(shape).stroke !== 'none' &&
          shape.isPointInStroke(local))
      )
    })
  el('time').textContent = 'F ' + String(f).padStart(2, '0')
  el('state').textContent = covered ? 'Wrist covered' : 'Wrist visible'
  el('ray').textContent = !sign.checked ? 'Sign off' : hit ? 'Blocked' : 'Clear'
  el('paint').textContent = covered ? 'Covered' : 'Clear'
  el('yaw').textContent =
    (
      (Math.atan2(lens.matrix[0][2], lens.matrix[2][2]) * 180) /
      Math.PI
    ).toFixed(1) + '°'
  el('lens').textContent = lens.mm + ' mm'
  el('depth').textContent = depth.toFixed(3) + ' m'
  el('error').textContent = Math.hypot(pos.x - x, pos.y - y).toFixed(5) + ' px'
  ctx.clearRect(0, 0, 1280, 720)
  if (!guide.checked) return
  ctx.beginPath()
  for (const s of path) ctx.lineTo(...s.point)
  ctx.setLineDash([7, 7])
  ctx.strokeStyle = '#10262f'
  ctx.lineWidth = 6
  ctx.stroke()
  ctx.strokeStyle = '#fff5d0'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.setLineDash([])
  ctx.beginPath()
  ctx.arc(x, y, 22, 0, 2 * Math.PI)
  ctx.lineWidth = 8
  ctx.strokeStyle = '#142933'
  ctx.stroke()
  ctx.strokeStyle = '#ffd163'
  ctx.lineWidth = 4
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(pos.x - 12, pos.y)
  ctx.lineTo(pos.x + 12, pos.y)
  ctx.moveTo(pos.x, pos.y - 12)
  ctx.lineTo(pos.x, pos.y + 12)
  ctx.strokeStyle = '#142933'
  ctx.lineWidth = 7
  ctx.stroke()
  ctx.strokeStyle = '#a5ffe1'
  ctx.lineWidth = 3
  ctx.stroke()
}
function stop() {
  cancelAnimationFrame(task)
  sound.pause()
  el('play').textContent = 'Play 1×'
}
function jump(n: number) {
  stop()
  draw(n)
}
function tick() {
  const n = Math.floor(sound.currentTime * fps)
  if (n !== f) draw(n)
  if (!sound.paused) task = requestAnimationFrame(tick)
}
el('play').onclick = async () => {
  if (!sound.paused) return stop()
  if (f === frames - 1) draw(0)
  sound.currentTime = f / fps
  await sound.play()
  el('play').textContent = 'Pause'
  tick()
}
sound.onended = () => jump(frames - 1)
seek.oninput = () => jump(seek.valueAsNumber)
el('prev').onclick = () => jump(f - 1)
el('next').onclick = () => jump(f + 1)
sign.onchange = guide.onchange = () => draw(f)
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-f]'))
  b.onclick = () => jump(Number(b.dataset.f))
function save(name: string, obj: unknown) {
  const a = document.createElement('a')
  a.download = 'first-light.' + name + '.json'
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(obj)], { type: 'application/json' }),
  )
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
el('cache').onclick = () => save('cache', cache)
el('save').onclick = () => save('project', project)
window.onresize = () => {
  // Measure the rest drawing. Measuring a posed arm applies the pose twice.
  player.restore()
  player.resize?.()
  draw(f)
}
draw(0)
