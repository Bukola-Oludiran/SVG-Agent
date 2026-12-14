import {
  bakeBody,
  UnreachableBody,
  type BodyPlan,
  type BodyRig,
} from '../../src/characters/body'
import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'

// Bind controls before inserting the artwork, as in the M47 dialogue room.
const controls = new Map(
  [...document.querySelectorAll<HTMLElement>('[id]')].map((e) => [e.id, e]),
)
const el = (id: string) => controls.get(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const { base, rig, plan } = JSON.parse(el('data').textContent!) as {
  base: StudioProject
  rig: BodyRig
  plan: BodyPlan
}
el('data').remove()
if (base.asset.kind !== 'svg') throw Error('Expected body SVG')
el('stage').innerHTML = base.asset.source
const svg = el('stage').querySelector('svg')!
const renderer = svgRenderer(svg, base.asset)
const seek = input('seek'),
  key = el('key') as HTMLSelectElement
const handoff = input('handoff'),
  x = input('x'),
  y = input('y')
const overlay = el('overlay'),
  owner = el('owner')
const title = (id: string) => id[0]!.toUpperCase() + id.slice(1)
const label = (socket: string) =>
  title(socket) + (['near', 'far'].includes(socket) ? ' foot' : ' hand')
const baseline = bakeBody(base, rig, plan)
let verified = baseline,
  draft = structuredClone(plan),
  saved = plan
let clock = compileMotion(verified.project.motion)
const parcel = () => draft.props[0]!
const keyframe = () => parcel().keys[key.selectedIndex]!
const grips = plan.actors.flatMap((a) =>
  a.hands.flatMap((h) => h.grips.filter((g) => g.prop === parcel().target)),
)
const start = Math.max(...grips.map((g) => g.start))
const end = Math.min(...grips.map((g) => g.end)) - 1
handoff.min = String(start)
handoff.max = String(end)
el('interval').textContent =
  `Mira and Sol share the grip on frames ${start}–${end}. Choose a frame in this range.`
seek.max = String(plan.frames - 1)
const percent = (f: number) => (100 * f) / (plan.frames - 1) + '%'
el('shared').style.left = percent(start - 0.5)
el('shared').style.width = percent(end - start + 1)
el('stats').textContent = `${plan.frames} frames  ·  ${plan.fps} fps`

// All overlays follow the solver's actual socket positions, including free limbs.
const cast = new Map(
  rig.actors.map((a) => {
    const div = document.createElement('div')
    div.className = 'person'
    const name = document.createElement('h3')
    name.textContent = title(a.id)
    div.append(name)
    el('crew').append(div)
    return [a.id, div]
  }),
)
const markers = baseline.sample(0).contacts.map((c) => {
  const row = document.createElement('div')
  row.className = 'row'
  const name = document.createElement('span')
  name.textContent = label(c.socket)
  const state = document.createElement('b')
  row.append(name, state)
  cast.get(c.actor)!.append(row)
  const dot = document.createElement('span')
  dot.className = 'socket'
  dot.dataset.name = c.socket
  overlay.append(dot)
  return { state, dot }
})
let frame = 0
function show(f: number) {
  frame = Math.min(plan.frames - 1, Math.max(0, f))
  seek.value = String(frame)
  el('time').textContent = `F ${String(frame).padStart(3, '0')}`
  renderer.render(clock.sample(frame / plan.fps))
  const pose = verified.sample(frame)
  const joint = pose.contacts.filter((c) => c.contact === 'grip').length > 1
  const name = title(pose.owners[0]!.actor)
  owner.textContent = joint ? `Shared grip · ${name} leads` : `${name} carries`
  owner.dataset.joint = String(joint)
  const view = svg.viewBox.baseVal
  pose.contacts.forEach((c, i) => {
    const { state, dot } = markers[i]!
    state.textContent = c.hand ?? c.contact ?? 'swing'
    state.dataset.contact = dot.dataset.contact = c.contact ?? ''
    dot.style.left = (100 * (c.actual[0] - view.x)) / view.width + '%'
    dot.style.top = (100 * (c.actual[1] - view.y)) / view.height + '%'
  })
}

let playing = false,
  loop = true,
  animation = 0
function stop() {
  playing = false
  cancelAnimationFrame(animation)
  el('play').textContent = 'Play'
}
function go(f: number) {
  stop()
  show(f)
}
function toggle() {
  if (playing) return stop()
  if (frame === plan.frames - 1) show(0)
  playing = true
  el('play').textContent = 'Pause'
  const origin = performance.now() - (1000 * frame) / plan.fps
  function tick(now: number) {
    const f = Math.max(0, Math.floor(((now - origin) * plan.fps) / 1000))
    if (!loop && f >= plan.frames) return go(plan.frames - 1)
    if (frame !== f % plan.frames) show(f % plan.frames)
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
}
el('play').onclick = toggle
seek.oninput = () => go(seek.valueAsNumber)
el('prev').onclick = () => go(frame - 1)
el('next').onclick = () => go(frame + 1)
el('jump').onclick = () => go(saved.props[0]!.owners[1]!.frame)
el('both').onclick = () => go(start)
el('loop').onclick = () =>
  el('loop').setAttribute('aria-pressed', String((loop = !loop)))
el('sockets').onclick = () => {
  overlay.hidden = !overlay.hidden
  el('sockets').setAttribute('aria-pressed', String(!overlay.hidden))
}
new ResizeObserver(() => {
  // Recompute screen transforms from the rest art, never from the last pose.
  renderer.restore()
  renderer.resize?.()
  show(frame)
}).observe(el('stage'))

function status(message: string, kind: 'dirty' | 'error' | 'ready') {
  el('status').textContent = message
  el('status').toggleAttribute('data-dirty', kind === 'dirty')
  el('status').toggleAttribute('data-error', kind === 'error')
  button('save').disabled = button('project').disabled = kind !== 'ready'
}
function update() {
  el('marker').style.left = percent(saved.props[0]!.owners[1]!.frame)
  const error = verified.report.maxError.toFixed(3)
  status(
    `Verified all ${plan.frames} frames. Maximum socket error is ${error} units.`,
    'ready',
  )
}
function loadKey() {
  x.value = String(keyframe().point[0])
  y.value = String(keyframe().point[1])
}
function reset() {
  verified = baseline
  saved = plan
  draft = structuredClone(plan)
  clock = compileMotion(verified.project.motion)
  handoff.value = String(parcel().owners[1]!.frame)
  key.selectedIndex = parcel().keys.reduce(
    (i, k, n) => (k.frame <= handoff.valueAsNumber ? n : i),
    0,
  )
  key.disabled = false
  loadKey()
  update()
  go(0)
}
for (const k of parcel().keys) key.add(new Option(`Frame ${k.frame}`))
key.onchange = () => {
  loadKey()
  go(keyframe().frame)
}
for (const field of [handoff, x, y])
  field.oninput = () => {
    const value = handoff.valueAsNumber
    key.disabled = !x.validity.valid || !y.validity.valid
    if (!key.disabled) keyframe().point = [x.valueAsNumber, y.valueAsNumber]
    if (handoff.validity.valid) parcel().owners[1]!.frame = value
    status('Draft changes. Preview to check all frames before saving.', 'dirty')
    go(field === handoff && handoff.validity.valid ? value : keyframe().frame)
  }
el('apply').onclick = () => {
  stop()
  if (!handoff.validity.valid)
    return status(`Choose a whole frame from ${start} to ${end}.`, 'error')
  if (key.disabled)
    return status(
      'Enter both coordinates in the range −1,000,000 to 1,000,000.',
      'error',
    )
  try {
    // bakeBody checks every frame. Keep the last playable version on failure.
    const result = bakeBody(base, rig, draft)
    clock = compileMotion(result.project.motion)
    saved = structuredClone(draft)
    verified = result
    update()
    show(frame)
  } catch (error) {
    if (error instanceof UnreachableBody) show(error.misses[0]!.frame)
    const why = error instanceof Error ? error.message : 'Invalid body plan'
    status(why + '. Showing the last verified motion.', 'error')
  }
}
el('reset').onclick = reset
function download(name: string, value: unknown) {
  const link = document.createElement('a')
  link.download = name
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2) + '\n'], {
      type: 'application/json',
    }),
  )
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
el('save').onclick = () => download('handoff.plan.json', saved)
el('project').onclick = () => download('handoff.project.json', verified.project)
reset()
