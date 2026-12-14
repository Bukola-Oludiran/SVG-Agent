import { bakeStage } from '../../src/spatial/compile'
import type { Stage } from '../../src/spatial/schema'
import type { SpatialFrame } from '../../src/spatial/pose'
import type { BodyPlan, BodyRig } from '../../src/characters/body'
import {
  cameraAxes,
  fovFromFocal,
  unproject,
  type V3,
} from '../../src/film/projection'
import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'

const ui = new Map(
  [...document.querySelectorAll<HTMLElement>('[id]')].map((el) => [el.id, el]),
)
const el = (id: string) => ui.get(id)!
const field = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const select = (id: string) => el(id) as HTMLSelectElement
const { base, rig, plan, stage, reference } = JSON.parse(
  el('data').textContent!,
) as {
  base: StudioProject
  rig: BodyRig
  plan: BodyPlan
  stage: Stage
  reference: StudioProject
}
el('data').remove()
const seek = field('seek'),
  cam = select('camera'),
  parcel = select('parcel')
const overlay = el('overlay') as HTMLCanvasElement
const diagram = el('diagram') as HTMLCanvasElement
const { frames, fps } = plan
const transfer = plan.props[0]!.owners[1]!.frame
seek.max = String(frames - 1)
el('stats').textContent = `${frames} frames · ${fps} fps`
for (const key of stage.camera) cam.add(new Option('Frame ' + key.frame))
for (const key of stage.props[0]!.depth)
  parcel.add(new Option('Frame ' + key.frame))
for (const f of [...stage.camera.map((k) => k.frame), transfer]) {
  const tick = document.createElement('i')
  tick.style.left = (100 * f) / (frames - 1) + '%'
  el('marks').append(tick)
}

// Never mount both versions at once. Their SVG definitions have shared IDs.
const initial = bakeStage(base, rig, plan, stage)
const flatClock = compileMotion(reference.motion)
let verified = initial,
  saved = stage,
  draft = structuredClone(stage)
let clock = compileMotion(initial.project.motion)
let frame = 0,
  flat = false,
  guides = false,
  running = false,
  animation = 0
let svg: SVGSVGElement, renderer: ReturnType<typeof svgRenderer> | undefined
function mount() {
  renderer?.destroy()
  const { asset } = flat ? reference : verified.project
  if (asset.kind !== 'svg') throw Error('Expected SVG artwork')
  el('stage').innerHTML = asset.source
  svg = el('stage').querySelector('svg')!
  renderer = svgRenderer(svg, asset)
  el('spatial').setAttribute('aria-pressed', String(!flat))
  el('compare').setAttribute('aria-pressed', String(flat))
  button('guides').disabled = flat
  overlay.hidden = flat || !guides
  el('readout').hidden = flat
}

const mint = '#85ead1',
  gold = '#ffdb79',
  coral = '#ff9070',
  pale = '#fff5dd'
function context(canvas: HTMLCanvasElement) {
  const scale = Math.min(2, devicePixelRatio)
  const [w, h] = [canvas.clientWidth, canvas.clientHeight]
  if (
    canvas.width !== Math.round(w * scale) ||
    canvas.height !== Math.round(h * scale)
  ) {
    canvas.width = Math.round(w * scale)
    canvas.height = Math.round(h * scale)
  }
  const ctx = canvas.getContext('2d')!
  ctx.setTransform(scale, 0, 0, scale, 0, 0)
  ctx.clearRect(0, 0, w, h)
  return { ctx, w, h }
}

// Intersect the camera's image plane with world-horizontal rays. This
// keeps the horizon correct even if the original shot tilts or rolls.
function marks(pose: SpatialFrame) {
  const { ctx, w, h } = context(overlay)
  const view = svg.viewBox.baseVal
  const { lens } = pose
  const { right, down, forward } = cameraAxes(lens)
  const horizon = (x: number) =>
    lens.principal[1] -
    (lens.focal * forward[1] + (x - lens.principal[0]) * right[1]) / down[1]
  if (Math.abs(down[1]) > 1e-6) {
    ctx.beginPath()
    ctx.moveTo(0, ((horizon(view.x) - view.y) * h) / view.height)
    ctx.lineTo(w, ((horizon(view.x + view.width) - view.y) * h) / view.height)
    ctx.setLineDash([7, 5])
    ctx.lineWidth = 3
    ctx.strokeStyle = '#231d3a90'
    ctx.stroke()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = pale
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const c of pose.contacts) {
    if (!c.contact) continue
    const [x, y] = c.actual
    ctx.beginPath()
    ctx.arc(
      ((x - view.x) * w) / view.width,
      ((y - view.y) * h) / view.height,
      Math.max(4, w * 0.008),
      0,
      Math.PI * 2,
    )
    ctx.lineWidth = 5
    ctx.strokeStyle = '#231d3a'
    ctx.stroke()
    ctx.lineWidth = 2.5
    ctx.strokeStyle = c.contact === 'grip' ? gold : mint
    ctx.stroke()
  }
}

function overhead(pose: SpatialFrame) {
  const { ctx, w, h } = context(diagram)
  if (!w || !h) return
  const { lens, centers } = pose
  const colors: Record<string, string> = { mira: coral, sol: mint, crate: gold }
  const points = [
    ...saved.camera.map((k) => k.position),
    ...Object.values(centers),
  ]
  const z0 = Math.min(...points.map((p) => p[2])),
    z1 = Math.max(...points.map((p) => p[2]))
  const x0 = Math.min(...points.map((p) => p[0])),
    x1 = Math.max(...points.map((p) => p[0]))
  const scale = Math.min(
    (w - 64) / Math.max(1, z1 - z0),
    (h - 46) / Math.max(1, x1 - x0),
  )
  const x = (p: V3) => w / 2 + (p[2] - (z0 + z1) / 2) * scale
  const y = (p: V3) => h / 2 + (p[0] - (x0 + x1) / 2) * scale
  const view = svg.viewBox.baseVal
  const camera = lens.position
  const far = Math.max(lens.near + 1, z1 - z0)
  const ray = (u: number) => unproject(lens, [u, lens.principal[1]], far)
  const left = ray(view.x),
    right = ray(view.x + view.width)
  ctx.beginPath()
  ctx.moveTo(x(camera), y(camera))
  ctx.lineTo(x(left), y(left))
  ctx.lineTo(x(right), y(right))
  ctx.closePath()
  ctx.fillStyle = '#85ead11e'
  ctx.fill()
  ctx.strokeStyle = '#85ead19a'
  ctx.stroke()
  ctx.beginPath()
  for (const k of saved.camera) ctx.lineTo(x(k.position), y(k.position))
  ctx.setLineDash([3, 4])
  ctx.strokeStyle = pale
  ctx.stroke()
  ctx.setLineDash([])
  const point = (p: V3, c: string, r: number) => {
    ctx.beginPath()
    ctx.arc(x(p), y(p), r, 0, Math.PI * 2)
    ctx.fillStyle = c
    ctx.fill()
    ctx.lineWidth = 2
    ctx.strokeStyle = '#141129'
    ctx.stroke()
  }
  for (const k of saved.camera) point(k.position, pale, 3)
  for (const [name, p] of Object.entries({ ...centers, camera })) {
    point(p, colors[name] ?? pale, 6)
    ctx.fillStyle = colors[name] ?? pale
    ctx.font = 'bold 12px system-ui'
    ctx.textAlign = 'center'
    ctx.fillText(
      name === 'camera'
        ? 'Camera'
        : name === 'crate'
          ? 'Parcel'
          : name === 'mira'
            ? 'Mira'
            : 'Sol',
      x(p),
      y(p) - 11,
    )
  }
}

function show(value: number) {
  frame = Math.min(frames - 1, Math.max(0, value))
  seek.value = String(frame)
  el('time').textContent = 'F ' + String(frame).padStart(3, '0')
  renderer!.render((flat ? flatClock : clock).sample(frame / fps))
  if (flat) return
  const pose = verified.sample(frame)
  if (guides) marks(pose)
  overhead(pose)
  const { lens, centers } = pose
  el('angle').textContent =
    fovFromFocal(svg.viewBox.baseVal.width, lens.focal).toFixed(1) + '°'
  el('dolly').textContent = lens.position[2].toFixed(1)
  el('depth').textContent = centers.crate![2].toFixed(1)
  const grips = pose.contacts.filter((c) => c.contact === 'grip')
  el('count').textContent = String(grips.length)
  const actor = pose.owners[0]!.actor === 'mira' ? 'Mira' : 'Sol'
  el('source').textContent =
    grips.length > 1 ? `Shared grip · ${actor} leads` : `${actor} carries`
}
function stop() {
  cancelAnimationFrame(animation)
  running = false
  el('play').textContent = 'Play'
}
function seekTo(f: number) {
  stop()
  show(f)
}
function mode(asFlat: boolean) {
  if (asFlat === flat) return
  flat = asFlat
  mount()
  show(frame)
}
el('play').onclick = () => {
  if (running) return stop()
  if (frame === frames - 1) show(0)
  running = true
  el('play').textContent = 'Pause'
  const start = performance.now() - (1000 * frame) / fps
  function tick(now: number) {
    const next = Math.max(0, Math.floor(((now - start) * fps) / 1000)) % frames
    if (next !== frame) show(next)
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
seek.oninput = () => seekTo(seek.valueAsNumber)
el('prev').onclick = () => seekTo(frame - 1)
el('next').onclick = () => seekTo(frame + 1)
el('jump').onclick = () => seekTo(transfer)
el('compare').onclick = () => mode(true)
el('spatial').onclick = () => mode(false)
el('guides').onclick = () => {
  guides = !guides
  overlay.hidden = !guides
  el('legend').hidden = !guides
  el('guides').setAttribute('aria-pressed', String(guides))
  show(frame)
}
new ResizeObserver(() => {
  if (!renderer) return
  renderer.restore()
  renderer.resize?.()
  show(frame)
}).observe(el('picture'))

const cameraKey = () => draft.camera[cam.selectedIndex]!
const propKey = () => draft.props[0]!.depth[parcel.selectedIndex]!
const keys = ['x', 'y', 'z', 'focal', 'propZ', 'yaw'].map(field)
function load() {
  const lens = cameraKey(),
    prop = propKey()
  const values = [...lens.position, lens.focal, prop.z, prop.yaw]
  keys.forEach((k, i) => {
    k.value = String(values[i])
  })
}
function status(message: string, state: 'ready' | 'dirty' | 'error') {
  el('status').textContent = message
  el('status').toggleAttribute('data-error', state === 'error')
  el('status').toggleAttribute('data-dirty', state === 'dirty')
  button('save').disabled = button('project').disabled = state !== 'ready'
}
function confirm() {
  const { plants, grips, frames } = verified.report
  status(
    `Verified all ${frames} frames · ${plants} foot contacts · ${grips} grips. Exports use the perspective view.`,
    'ready',
  )
}
function refresh() {
  cam.disabled = parcel.disabled = false
  flat = false
  clock = compileMotion(verified.project.motion)
  mount()
  confirm()
  show(frame)
}
function jumpKey(camera: boolean) {
  mode(false)
  seekTo(camera ? cameraKey().frame : propKey().frame)
}
for (const menu of [cam, parcel])
  menu.onchange = () => {
    load()
    jumpKey(menu === cam)
  }
for (const input of keys)
  input.oninput = () => {
    const valid = keys.every((k) => k.validity.valid)
    cam.disabled = parcel.disabled = !valid
    if (valid) {
      const n = (id: string) => field(id).valueAsNumber
      const key = cameraKey()
      key.position = [n('x'), n('y'), n('z')]
      key.focal = n('focal')
      propKey().z = n('propZ')
      propKey().yaw = n('yaw')
    }
    status('Draft changes. Preview to check all frames before saving.', 'dirty')
    jumpKey(input.id !== 'propZ' && input.id !== 'yaw')
  }
el('apply').onclick = () => {
  stop()
  mode(false)
  const invalid = keys.find((k) => !k.validity.valid)
  if (invalid) {
    status(invalid.validationMessage, 'error')
    invalid.focus()
    return
  }
  try {
    const next = structuredClone(draft)
    verified = bakeStage(base, rig, plan, next)
    saved = next
    refresh()
  } catch (e) {
    const error =
      e instanceof Error ? e.message : 'Could not preview this edit.'
    const miss = error.match(/frame (\d+)/i)
    if (miss) show(Number(miss[1]))
    status(error.slice(0, 220) + ' Showing the last verified stage.', 'error')
  }
}
function reset() {
  stop()
  verified = initial
  saved = stage
  draft = structuredClone(stage)
  frame = 0
  cam.selectedIndex = 0
  parcel.selectedIndex = 0
  load()
  refresh()
}
el('reset').onclick = reset
function save(name: string, value: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value) + '\n'], { type: 'application/json' }),
  )
  a.download = name + '.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
el('save').onclick = () => save('handoff.stage', saved)
el('project').onclick = () => save('handoff.project', verified.project)
reset()
