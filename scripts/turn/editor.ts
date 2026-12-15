import { bakeTurn, type TurnPlan } from '../../src/characters/turn'
import { compileMotion, type StudioProject } from '../../src/motion/core'
import { svgRenderer } from '../../src/motion/svg-player'
import { cameraAt, type FilmProject } from '../../src/film/core'
const el = (id: string) => document.getElementById(id)!
const field = (id: string) => el(id) as HTMLInputElement
const { base, turn, film, audio } = JSON.parse(el('data').textContent!) as {
  base: StudioProject
  turn: TurnPlan
  film: Omit<FilmProject, 'projects'>
  audio: string
}
const axis = el('axis') as HTMLSelectElement,
  key = el('key') as HTMLSelectElement
const seek = field('seek'),
  frame = field('frame'),
  yaw = field('yaw')
const chart = el('chart') as HTMLCanvasElement
const sound = new Audio('data:audio/wav;base64,' + audio)
const names: Record<string, string> = {
  head: 'Head',
  shoulders: 'Shoulders',
  hips: 'Hips',
  leftFoot: 'Left foot',
  rightFoot: 'Right foot',
}
const { frames, fps } = turn
seek.max = String(frames - 1)
let state = bakeTurn(base, turn)
let clock = compileMotion(state.project.motion)
if (base.asset.kind !== 'svg') throw Error('Expected SVG artwork')
el('stage').innerHTML = base.asset.source
const svg = el('stage').querySelector('svg')!
const renderer = svgRenderer(svg, base.asset)
let f = 0,
  request = 0
const lane = () => state.plan.axes[axis.selectedIndex]!
for (const a of turn.axes) axis.add(new Option(names[a.id] ?? a.id))
function draw() {
  const w = chart.clientWidth,
    h = 194
  chart.width = w * 2
  chart.height = h * 2
  chart.style.height = h + 'px'
  const ctx = chart.getContext('2d')!
  ctx.scale(2, 2)
  const x = (frame: number) => 91 + (frame / (frames - 1)) * (w - 105)
  ctx.font = '12px system-ui'
  state.plan.axes.forEach((a, i) => {
    const color = i === axis.selectedIndex ? '#ffdc8a' : '#84ead1'
    const y = (n: number) => 37 + i * 35 - n * 0.225
    ctx.fillStyle = color
    ctx.fillText(names[a.id] ?? a.id, 13, y(36))
    ctx.strokeStyle = '#484062'
    ctx.beginPath()
    ctx.moveTo(91, y(0))
    ctx.lineTo(w - 14, y(0))
    ctx.stroke()
    ctx.strokeStyle = color
    ctx.beginPath()
    for (const row of state.report.samples)
      ctx.lineTo(x(row.frame), y(row.axes[i]!.angle))
    ctx.stroke()
    for (const k of a.keys) {
      ctx.save()
      ctx.translate(x(k.frame), y(k.yaw))
      ctx.rotate(Math.PI / 4)
      ctx.fillRect(-2.3, -2.3, 4.6, 4.6)
      ctx.restore()
    }
  })
  ctx.fillStyle = '#ff9175'
  ctx.fillRect(x(f), 8, 2, h - 16)
}
function show(n: number) {
  f = Math.max(0, Math.min(frames - 1, n))
  seek.value = String(f)
  el('time').textContent = 'F ' + String(f).padStart(3, '0')
  const cam = cameraAt(film.shots[0]!, f)
  svg.style.transform = `scale(${cam.scale}) translate(${50 - (cam.x / film.width) * 100}%,${50 - (cam.y / film.height) * 100}%)`
  renderer.render(clock.sample(f / fps))
  const row = state.report.samples[f]!
  const readings = row.axes.map((a) => [
    names[a.id] ?? a.id,
    Math.round(a.angle) + '° · ' + a.target,
  ])
  readings.push(
    ...row.exposures.map((e) => [e.id === 'mira' ? 'Mira' : 'Pip', e.value]),
  )
  el('live').replaceChildren(
    ...readings.map(([label, value]) => {
      const d = document.createElement('div'),
        o = document.createElement('output')
      o.textContent = value!
      d.append(label!, o)
      return d
    }),
  )
  el('cue').textContent =
    f >= 174 && f < 202
      ? 'Pip  /  “Then why are we whispering?”'
      : f >= 84 && f < 146
        ? 'Mira  /  “It’s just a box. It definitely can’t hear us.”'
        : f < 84
          ? 'Mira approaches Sol.'
          : f < 174
            ? 'Sol takes the parcel.'
            : 'Mira looks at the passenger.'
  draw()
}
function stop() {
  sound.pause()
  cancelAnimationFrame(request)
  el('play').textContent = 'Play'
}
function jump(n: number) {
  stop()
  show(n)
}
function tick() {
  const now = Math.min(frames - 1, Math.floor(sound.currentTime * fps))
  if (now !== f) show(now)
  if (!sound.paused) request = requestAnimationFrame(tick)
}
sound.onended = () => jump(frames - 1)
el('play').onclick = async () => {
  if (!sound.paused) {
    stop()
    return
  }
  sound.currentTime = f === frames - 1 ? 0 : f / fps
  try {
    await sound.play()
    el('play').textContent = 'Pause'
    tick()
  } catch {
    stop()
  }
}
seek.oninput = () => jump(seek.valueAsNumber)
el('prev').onclick = () => jump(f - 1)
el('next').onclick = () => jump(f + 1)
for (const b of Array.from(
  document.querySelectorAll<HTMLButtonElement>('button[data-f]'),
))
  b.onclick = () => jump(Number(b.dataset.f))
chart.onclick = (e) =>
  jump(
    Math.round(((e.offsetX - 91) / (chart.clientWidth - 105)) * (frames - 1)),
  )
const status = (t: string) => {
  el('status').textContent = t
}
function select() {
  const a = lane(),
    k = a.keys[key.selectedIndex]!
  frame.disabled = key.selectedIndex === 0
  frame.value = String(k.frame)
  yaw.value = String(k.yaw)
  jump(k.frame)
}
function options(index = 0) {
  key.replaceChildren(
    ...lane().keys.map(
      (k) => new Option('F ' + k.frame + '   ·   ' + k.yaw + '°'),
    ),
  )
  key.selectedIndex = index
  select()
}
axis.onchange = () => options()
key.onchange = select
function apply(plan: TurnPlan, index: number) {
  stop()
  try {
    const next = bakeTurn(base, plan)
    clock = compileMotion(next.project.motion)
    state = next
    options(index)
    status('Applied · ' + next.report.switches.length + ' drawing changes')
  } catch (e) {
    status((e as Error).message + '. Previous take retained.')
  }
}
el('apply').onclick = () => {
  if (!frame.reportValidity() || !yaw.reportValidity()) return
  const next = structuredClone(state.plan)
  const k = next.axes[axis.selectedIndex]!.keys[key.selectedIndex]!
  k.frame = frame.valueAsNumber
  k.yaw = yaw.valueAsNumber
  apply(next, key.selectedIndex)
}
el('reset').onclick = () => {
  axis.selectedIndex = 0
  apply(turn, 0)
}
function save(name: string, v: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(v)], { type: 'application/json' }),
  )
  link.download = 'whisper.' + name + '.json'
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 2000)
}
el('save').onclick = () => save('turn', state.plan)
el('film').onclick = () =>
  save('film', { ...film, projects: { stage: state.project } })
window.onresize = draw
options()
status(
  state.report.switches.length + ' drawing changes · ' + frames + ' frames',
)
