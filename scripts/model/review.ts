import {
  bakeTurn,
  type ModelSheet,
  type TurnPlan,
} from '../../src/characters/model-sheet'
import {
  compileMotion,
  type StudioProject,
  type Sample,
} from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const init = JSON.parse(el('data').textContent!) as {
  base: StudioProject
  plan: TurnPlan
  sheet: ModelSheet
}
el('data').remove()
const { sheet, base } = init
let plan = init.plan
if (base.asset.kind !== 'svg') throw Error('Expected an SVG')
const print = location.hash === '#sheet'
if (print) {
  document.body.classList.add('print')
  el('brand').textContent = 'SVG-Agent   /   Model sheet   01'
  document.querySelector('.title')!.textContent =
    'Mira   /   Interplanetary courier'
}
for (const color of [
  '#251d39',
  '#55396e',
  '#35446a',
  '#008e91',
  '#62dcca',
  '#ffb52e',
  '#ff6927',
  '#b25539',
]) {
  const swatch = document.createElement('i')
  swatch.style.background = color
  el('swatches').append(swatch)
}
if (print) el('palette').append(el('swatches'))
el('actor').innerHTML = base.asset.source
const svg = el('actor').querySelector('svg')!
const renderer = svgRenderer(svg, base.asset)
let turn = bakeTurn(base, sheet, plan)
let engine = compileMotion(turn.project.motion)
const buttons = sheet.views.map((v, i) => {
  const clone = svg.cloneNode(true) as SVGSVGElement
  for (const other of sheet.views) {
    const group = clone.getElementById(other.target)!
    if (v === other) group.setAttribute('opacity', '1')
    else group.remove()
  }
  const card = document.createElement('button')
  const thumb = new Image()
  thumb.alt = ''
  thumb.src =
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(new XMLSerializer().serializeToString(clone))
  const text = document.createElement('b')
  text.textContent = label(v.name)
  const k = document.createElement('span')
  k.className = 'index'
  k.textContent = String(i + 1).padStart(2, '0')
  card.append(thumb, k, text)
  card.onclick = () => jump(plan.cues.find((c) => c.view === v.name)!.frame)
  el('views').append(card)
  return card
})
function label(name: string) {
  return name[0]!.toUpperCase() + name.slice(1).replace('-', ' ')
}
const select = el('joint') as HTMLSelectElement
for (const j of sheet.views[0]!.joints) select.add(new Option(j.name, j.name))
select.value = 'head'
const history: TurnPlan[] = []
const play = button('play'),
  range = input('slider'),
  angle = input('angle')
let frame = 0,
  playing = false,
  rig = false,
  start = 0,
  raf = 0,
  dirty = false
range.max = String(plan.frames - 1)
function draw() {
  dirty = false
  const pose = turn.sample(frame),
    i = sheet.views.findIndex((v) => v.name === pose.view)
  const v = sheet.views[i]!
  const samples = engine.sample(frame / plan.fps)
  renderer.render(samples)
  if (renderer.diagnostics.length) throw Error(renderer.diagnostics[0]!.message)
  buttons.forEach((b, k) => b.setAttribute('aria-current', String(k === i)))
  el('position').textContent = String(i + 1).padStart(2, '0')
  el('heading').textContent = label(v.name)
  range.value = String(frame)
  el('time').textContent =
    'F ' + String(frame).padStart(3, '0') + ' / ' + (plan.frames - 1)
  const overlay = el('overlay')
  overlay.replaceChildren()
  if (!rig) return
  const target = v.joints.find((j) => j.name === select.value)!.target
  const angleFor = (s: Sample) =>
    s.target === target && s.property === 'rotation'
  // The demo artwork mirrors its outer groups for left-facing drawings.
  const reflected = svg.getElementById(target)!
    .parentElement as unknown as SVGGraphicsElement
  const m = reflected.getCTM()!
  angle.value = String(
    (samples.find(angleFor)?.value ?? 0) * Math.sign(m.a * m.d - m.b * m.c),
  )
  el('degrees').textContent = angle.value + '°'
  const lines = v.joints
    .filter((j) => j.parent)
    .map(
      (j) =>
        `<path d="M${pose.joints[j.name]} L${pose.joints[j.parent!]}" stroke="#fff9dc" stroke-width="2.2"/>`,
    )
  const joints = v.joints.map((j) => {
    const [x, y] = pose.joints[j.name]!
    return `<circle cx="${x}" cy="${y}" r="${j.name === select.value ? 8 : 5.5}" fill="${j.name === select.value ? '#ff6724' : '#59f8d5'}" stroke="#251d39" stroke-width="2"/>`
  })
  const sockets = Object.values(pose.sockets).map(
    ([x, y]) =>
      `<path transform="translate(${x} ${y})" d="M0 -6L6 0 0 6 -6 0Z" stroke="#251d39" stroke-width="2" fill="#ffbd37"/>`,
  )
  overlay.innerHTML = [...lines, ...joints, ...sockets].join('')
}
function pause() {
  playing = false
  cancelAnimationFrame(raf)
  play.setAttribute('aria-pressed', 'false')
  play.textContent = frame === plan.frames - 1 ? 'Replay' : 'Play'
}
function jump(f: number) {
  frame = Math.max(0, Math.min(f, plan.frames - 1))
  pause()
  draw()
}
function loop(t: number) {
  if (!playing) return
  const f = Math.max(0, Math.floor(((t - start) * plan.fps) / 1000))
  if (f >= plan.frames) {
    jump(plan.frames - 1)
    return
  }
  if (f !== frame) {
    frame = f
    draw()
  }
  raf = requestAnimationFrame(loop)
}
play.onclick = () => {
  if (playing) {
    pause()
    return
  }
  if (frame === plan.frames - 1) jump(0)
  if (dirty) draw()
  start = performance.now() - (1000 * frame) / plan.fps
  playing = true
  play.textContent = 'Pause'
  play.setAttribute('aria-pressed', 'true')
  raf = requestAnimationFrame(loop)
}
el('prev').onclick = () => jump(frame - 1)
el('next').onclick = () => jump(frame + 1)
range.oninput = () => jump(Number(range.value))
select.onchange = () => jump(frame)
el('toggle').onclick = () => {
  rig = !rig
  el('rig').hidden = !rig
  el('toggle').textContent = rig ? 'Hide rig' : 'Show rig'
  el('toggle').setAttribute('aria-pressed', String(rig))
  el('message').textContent = rig
    ? 'Gold marks an attachment. Select a joint, choose an angle, then set the key.'
    : 'Select a view or step through the turn with the arrow keys.'
  draw()
}
function replace(next: TurnPlan) {
  const baked = bakeTurn(base, sheet, next)
  plan = next
  turn = baked
  engine = compileMotion(baked.project.motion)
  button('undo').disabled = history.length === 0
  jump(frame)
}
angle.oninput = () => {
  pause()
  dirty = true
  el('degrees').textContent = angle.value + '°'
  el('message').textContent =
    'Set key to apply ' + select.value + ' at frame ' + frame + '.'
}
button('set').onclick = () => {
  const next = structuredClone(plan)
  let channel = next.channels.find((c) => c.joint === select.value)
  if (!channel) {
    channel = { joint: select.value, keys: [{ frame: 0, degrees: 0 }] }
    next.channels.push(channel)
  }
  const existing = channel.keys.find((k) => k.frame === frame)
  if (existing) existing.degrees = Number(angle.value)
  else
    channel.keys.push({
      frame,
      degrees: Number(angle.value),
      ease: 'sine.inOut',
    })
  channel.keys.sort((a, b) => a.frame - b.frame)
  history.push(plan)
  replace(next)
  el('message').textContent =
    'Set ' +
    select.value +
    ' at frame ' +
    frame +
    '. Play to check the motion across views.'
}
button('undo').onclick = () => {
  replace(history.pop()!)
  el('message').textContent = 'Last pose edit removed.'
}
function save(item: unknown, name: string) {
  pause()
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(item, null, 2)], { type: 'application/json' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
el('save').onclick = () => save(turn.project, 'mira.project.json')
el('plan').onclick = () => save(plan, 'mira.turn.json')
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
})
document.onkeydown = (e) => {
  if (
    e.ctrlKey ||
    e.metaKey ||
    e.altKey ||
    e.target === select ||
    e.target === angle
  )
    return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    jump(frame + (e.key === 'ArrowLeft' ? -1 : 1))
  }
}
jump(0)
