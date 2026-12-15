import { createFilm, type FilmController } from '../../src/film/player'
import { cameraAt, type FilmProject } from '../../src/film/core'
import { mountTrace } from '../../src/film/trace-browser'
import { fingerprint } from '../../src/film/continuity/schema'
import { transformPoint, type Point } from '../../src/motion/spaces'
import { invert } from '../../src/coords/mat'
import type {
  ReachRig,
  ReachEdits,
  ReachSegment,
} from '../../src/motion/reach-path'
import { buildTake, tracePlan, verifyTake, type Take } from './reach-session'

const el = (id: string) => document.getElementById(id)!
const inp = (id: string) => el(id) as HTMLInputElement
const sel = (id: string) => el(id) as HTMLSelectElement
const text = (id: string, t: string) => (el(id).textContent = t)
const {
  source,
  rig,
  edits,
  proofs,
}: {
  source: FilmProject
  rig: ReachRig
  edits: ReachEdits
  proofs: ReturnType<typeof verifyTake>[]
} = JSON.parse(el('data').textContent!)
el('data').remove()
const baseline = buildTake(source, rig, { version: 1, segments: [] })
const initial = buildTake(source, rig, edits)
const { width: w, height: h } = source,
  shot = source.shots[0]!,
  first = shot.motionStartFrame
const overlay = document.getElementById('overlay') as unknown as SVGSVGElement
overlay.setAttribute('viewBox', `0 0 ${w} ${h}`)
const segment = sel('segment'),
  shape = sel('shape'),
  follow = sel('follow'),
  display = sel('display'),
  scrub = inp('frame')
const ranges: [number, number][] = []
let from = first
for (const [a, b] of rig.contacts) {
  if (a - from >= 2) ranges.push([from, a])
  from = b - 1
}
if (rig.chart.at(-1)![0] - from >= 2) ranges.push([from, rig.chart.at(-1)![0]])
if (!ranges.length) throw Error('No free interval')
for (const s of edits.segments) {
  if (!ranges.some(([a, b]) => a === s.start && b === s.end)) {
    const i = ranges.findIndex(([a, b]) => a <= s.start && s.end <= b)
    if (i < 0) throw Error('Incompatible segment')
    const [a, b] = ranges[i]!
    const pieces: [number, number][] = [
      [a, s.start],
      [s.start, s.end],
      [s.end, b],
    ]
    ranges.splice(i, 1, ...pieces.filter(([x, y]) => y - x >= 2))
  }
}
ranges.forEach(([a, b], i) =>
  segment.add(
    new Option(
      (i === 0 ? 'Approach' : i === ranges.length - 1 ? 'Exit' : 'Lift ' + i) +
        ' · ' +
        a +
        '–' +
        b,
      String(i),
    ),
  ),
)
const range = () => ranges[Number(segment.value)]!
const pick = () =>
  take.edits.segments.find(
    (s) => s.start === range()[0] && s.end === range()[1],
  )
const history: Take[] = [baseline, initial],
  evidence = new Map(proofs.map((p) => [p.source, p]))
let index = 1,
  take = initial,
  player: FilmController | undefined,
  frame = 0,
  busy = false,
  playing = false
let drawing: Point[] | undefined,
  handle = -1,
  guide = false,
  animation = 0
const vars = ['startSpeed', 'endSpeed', 'turn', 'curl'] as const
const mint = '#75efd1',
  peach = '#ffaf80',
  gold = '#fbd471'
const displayed = () => (display.value === 'control' ? baseline : take)
const project = (p: Point): Point => {
  const c = cameraAt(shot, frame)
  return [w / 2 + (p[0] - c.x) * c.scale, h / 2 + (p[1] - c.y) * c.scale]
}
const local = (p: Point) => project(transformPoint(take.rows[frame]!.parent, p))
function eventPoint(e: PointerEvent): Point {
  const rect = overlay.getBoundingClientRect(),
    c = cameraAt(shot, frame)
  return transformPoint(invert(take.rows[frame]!.parent), [
    c.x + (((e.clientX - rect.left) / rect.width - 0.5) * w) / c.scale,
    c.y + (((e.clientY - rect.top) / rect.height - 0.5) * h) / c.scale,
  ])
}
const poly = (pts: Point[], color: string, width: number, dash = '') =>
  `<polyline points="${pts.join(' ')}" fill="none" stroke="${color}" stroke-width="${width}" stroke-linecap="round" stroke-dasharray="${dash}"/>`
const dot = ([x, y]: Point, color: string, size: number) =>
  `<circle cx="${x}" cy="${y}" r="${size}" stroke="#10181e" stroke-width="3" fill="${color}"/>`
function guidePath(s = pick()) {
  const row = displayed().rows[frame]!
  const follow = sel('follow').value === 'wrist' ? 'wrist' : 'tip'
  const path = (t: Take) =>
    t.rows.map((r) => project(follow === 'tip' ? r.documentTip : r.goal))
  const current = path(take)
  const p = local(row.root),
    q = local(row.elbow),
    u = local(row.wrist),
    v = local(row.tip)
  let html = poly(path(baseline), peach, 5, '12 10') + poly(current, mint, 5)
  html += current
    .map((p, i) => dot(p, take.rows[i]!.contact ? gold : mint, 7))
    .join('')
  html +=
    poly([p, q, u, v], '#f0f6f7', 3, '10 8') +
    dot(p, '#ffffff', 10) +
    dot(q, peach, 10) +
    dot(u, 'white', 9) +
    dot(v, gold, 10)
  html += dot(project(row.surface), '#ff7969', 6)
  if (s && display.value !== 'control') {
    const a = local(take.rows[s.start - first]![s.follow]),
      b = local(take.rows[s.end - first]![s.follow])
    if (s.shape.kind === 'curve') {
      const handles = s.shape.handles.map(local)
      html +=
        poly([a, handles[0]!], peach, 3) + poly([handles[1]!, b], peach, 3)
      handles.forEach(
        ([x, y], i) =>
          (html += `<rect data-handle="${i}" x="${x - 14}" y="${y - 14}" width="28" height="28" rx="4" stroke="#10181e" stroke-width="4" fill="${peach}"/>`),
      )
    }
    if (s.guide)
      html +=
        poly([q, local(s.guide)], peach, 3) + dot(local(s.guide), peach, 11)
  }
  if (drawing) html += poly(drawing.map(local), 'white', 4)
  overlay.innerHTML = html
}
const dist = (p: Point, q: Point) => Math.hypot(p[0] - q[0], p[1] - q[1])
function speeds(t: Take) {
  const pts = t.rows.map((r) =>
    follow.value === 'tip' ? r.documentTip : r.goal,
  )
  return pts.map((p, i) => (i ? dist(p, pts[i - 1]!) : 0))
}
function chart() {
  const a = speeds(baseline),
    b = speeds(take)
  const scale = 53 / Math.max(1, ...a, ...b)
  const travel = 28 / Math.max(1, ...take.rows.map((r) => Math.abs(r.travel)))
  const dx = 752 / (a.length - 1)
  const x = (i: number) => 115 + i * dx
  const graph = (values: number[], color: string) =>
    poly(
      values.map((v, i) => [x(i), 70 - v * scale]),
      color,
      2.5,
    )
  const ticks = take.rows
    .map((r, i) =>
      r.contact
        ? `<rect x="${x(i) - dx / 2}" y="0" width="${dx}" height="135" fill="#fbd471" opacity=".12"/>`
        : '',
    )
    .join('')
  const labels = take.lows
    .map(
      (f) =>
        `<text x="${x(f - first)}" y="129" text-anchor="middle">${f}</text>`,
    )
    .join('')
  el('chart').innerHTML =
    ticks +
    graph(a, peach) +
    graph(b, mint) +
    poly(
      take.rows.map((r, i) => [x(i), 78 + r.travel * travel]),
      gold,
      3,
    ) +
    `<g font-size="14" fill="#d7ebee" font-family="monospace"><text x="12" y="47">px / frame</text><text x="12" y="98">Surface</text>${labels}</g><path stroke="white" stroke-width="2" d="M${x(frame)} 0v135"/>`
  const r = displayed().rows[frame]!
  text(
    'metrics',
    (r.contact ? 'LOCKED' : 'FREE') +
      '　·　' +
      (displayed() === baseline ? a : b)[frame]!.toFixed(1) +
      ' px/frame　·　Surface ' +
      r.travel.toFixed(2) +
      ' px　·　Gap ' +
      r.gap.toFixed(r.contact ? 4 : 1) +
      ' px',
  )
}
function stop() {
  playing = false
  cancelAnimationFrame(animation)
  text('play', 'Play')
}
async function show(i: number) {
  frame = Math.min(take.rows.length - 1, Math.max(0, i))
  scrub.value = String(frame)
  text('time', 'F ' + (frame + first))
  guidePath()
  chart()
  await player?.seek(frame / source.fps)
}
function fields() {
  const s = pick()
  shape.value = s?.shape.kind ?? 'reference'
  follow.value = s?.follow ?? 'tip'
  for (const key of vars) {
    inp(key).value = String(s?.[key] ?? (key.includes('Speed') ? 1 : 0))
    text(key + 'Out', inp(key).value)
    inp(key).disabled = !s
  }
  inp('undo').disabled = index === 0
  inp('redo').disabled = index === history.length - 1
  inp('clear').disabled = !s?.guide
  inp('pole').disabled = !s
  guide = false
  text(
    'hint',
    s?.shape.kind === 'drawn'
      ? 'Draw directly on the picture. Both endpoints stay fixed.'
      : 'The guide steers the elbow on free frames only. Wrist turn and curl use degrees.',
  )
  const proof = evidence.get(fingerprint(displayed().film))
  text(
    'proof',
    proof
      ? `Player verified  ·  ${proof.checked} contacts  ·  peak gap ${proof.peak?.toFixed(5)} screen px  ·  impacts ${proof.lows.join(' / ')}`
      : 'Solved. Verify in player to check the painted contact and camera.',
  )
  inp('export').disabled = !proof
}
function problem(e: unknown) {
  text('message', e instanceof Error ? e.message : String(e))
  fields()
  guidePath()
}
async function mount(next: Take, action: 'new' | number, control = false) {
  if (busy) return
  stop()
  busy = true
  const nextHost = document.createElement('div')
  nextHost.style.cssText = 'position:absolute;inset:0;visibility:hidden'
  el('scene').append(nextHost)
  try {
    const view = await createFilm(
      nextHost,
      control ? baseline.film : next.film,
      { observeVisibility: false, respectReducedMotion: false },
    )
    await view.seek(frame / source.fps)
    if (view.diagnostics.length) throw Error(view.diagnostics[0]!.message)
    player?.destroy()
    el('scene').replaceChildren(nextHost)
    nextHost.style.visibility = ''
    player = view
    if (action === 'new') {
      history.splice(index + 1)
      history.push(next)
      index++
    } else index = action
    take = next
    display.value = control ? 'control' : 'edit'
    text('message', '')
    fields()
    await show(frame)
  } catch (e) {
    nextHost.remove()
    problem(e)
  } finally {
    busy = false
  }
}
function apply(data: ReachEdits) {
  if (busy) return
  try {
    const next = buildTake(source, rig, data)
    if (
      next.edits.segments.some(
        (s) => !ranges.some(([a, b]) => a === s.start && b === s.end),
      )
    ) {
      throw Error(
        'Different segment boundaries. Use reach-path to build a new editor for this recipe.',
      )
    }
    void mount(next, 'new')
  } catch (e) {
    problem(e)
  }
}
function replace(s?: ReachSegment) {
  const segments = take.edits.segments.filter((v) => v !== pick())
  if (s) segments.push(s)
  apply({ version: 1, segments })
}
function edit(change: (s: ReachSegment) => void) {
  const s = structuredClone(pick())
  if (!s) return
  change(s)
  replace(s)
}
function startDrawing() {
  stop()
  inp('guides').checked = true
  overlay.style.display = ''
  text(
    'hint',
    'Drag a stroke across the picture. The path snaps to the locked ends.',
  )
}
function makeShape(kind: string, points?: Point[]) {
  const [start, end] = range()
  const target = follow.value === 'wrist' ? 'wrist' : 'tip'
  const s: ReachSegment = structuredClone(pick()) ?? {
    start,
    end,
    follow: target,
    startSpeed: 1,
    endSpeed: 1,
    turn: 0,
    curl: 0,
    shape: { kind: 'line' },
  }
  s.follow = target
  if (kind === 'reference') return replace()
  if (kind === 'drawn') {
    if (!points) return startDrawing()
    s.shape = { kind: 'drawn', points }
  } else if (kind === 'line') s.shape = { kind: 'line' }
  else {
    const at = (k: number) =>
      take.rows[start - first + Math.round((end - start) * k)]![target]
    s.shape = { kind: 'curve', handles: [at(0.33), at(0.67)] }
  }
  replace(s)
}
const controls = [
  ['Start speed', 0, 2, 0.01],
  ['End speed', 0, 2, 0.01],
  ['Wrist turn', -40, 40, 1],
  ['Finger curl', -40, 40, 1],
] as const
vars.forEach((key, i) => {
  const [label, min, max, step] = controls[i]!
  const parent = document.createElement('label')
  parent.textContent = label
  const slider = document.createElement('input'),
    out = document.createElement('output')
  Object.assign(slider, { type: 'range', min, max, step, id: key })
  out.id = key + 'Out'
  parent.append(slider, out)
  el(i < 2 ? 'sliders' : 'angles').append(parent)
  slider.oninput = () => (out.textContent = slider.value)
  slider.onchange = () => edit((s) => (s[key] = Number(slider.value)))
})
function scrubTo(i: number) {
  if (!busy) {
    stop()
    void show(i)
  }
}
segment.onchange = () => {
  fields()
  scrubTo(Math.round((range()[0] + range()[1]) / 2) - first)
}
shape.onchange = () => makeShape(shape.value)
follow.onchange = () => {
  if (pick()) makeShape(shape.value)
  else chart()
}
inp('guides').onchange = () =>
  (overlay.style.display = inp('guides').checked ? '' : 'none')
display.onchange = () => void mount(take, index, display.value === 'control')
el('prev').onclick = () => scrubTo(frame - 1)
el('next').onclick = () => scrubTo(frame + 1)
scrub.max = String(take.rows.length - 1)
scrub.min = '0'
scrub.oninput = () => scrubTo(Number(scrub.value))
el('chart').onclick = (e) =>
  scrubTo(
    Math.round(
      (((e.offsetX / el('chart').clientWidth) * 900 - 115) / 752) *
        (take.rows.length - 1),
    ),
  )
el('play').onclick = () => {
  if (playing) return stop()
  if (busy) return
  playing = true
  text('play', 'Pause')
  const start = performance.now(),
    origin = frame === take.rows.length - 1 ? 0 : frame
  const next = async () => {
    const i =
      origin +
      Math.floor(
        ((performance.now() - start) * source.fps * Number(sel('rate').value)) /
          1000,
      )
    await show(i)
    if (i >= take.rows.length - 1) return stop()
    if (playing) animation = requestAnimationFrame(next)
  }
  void next()
}
el('undo').onclick = () => {
  if (index > 0) void mount(history[index - 1]!, index - 1)
}
el('redo').onclick = () => {
  if (index < history.length - 1) void mount(history[index + 1]!, index + 1)
}
el('restore').onclick = () => replace()
el('pole').onclick = () => {
  startDrawing()
  guide = true
  text('hint', 'Click a point near the elbow. The shoulder remains planted.')
}
el('clear').onclick = () => edit((s) => delete s.guide)
overlay.onpointerdown = (e) => {
  if (busy || display.value === 'control') return
  stop()
  if (guide) {
    guide = false
    return edit((s) => (s.guide = eventPoint(e)))
  }
  const hit = (e.target as SVGElement).getAttribute('data-handle')
  if (shape.value === 'drawn') drawing = [eventPoint(e)]
  else if (hit !== null) handle = Number(hit)
  else return
  overlay.setPointerCapture(e.pointerId)
}
overlay.onpointermove = (e) => {
  if (drawing && drawing.length < 512) {
    drawing.push(eventPoint(e))
    guidePath()
  }
  if (handle >= 0) {
    const s = structuredClone(pick())
    if (s?.shape.kind === 'curve') {
      s.shape.handles[handle] = eventPoint(e)
      guidePath(s)
    }
  }
}
overlay.onpointerup = (e) => {
  if (drawing) {
    const points = drawing
    drawing = undefined
    makeShape('drawn', points)
  }
  if (handle >= 0) {
    const i = handle
    handle = -1
    edit((s) => {
      if (s.shape.kind === 'curve') s.shape.handles[i] = eventPoint(e)
    })
  }
}
overlay.onpointercancel = () => {
  drawing = undefined
  handle = -1
  fields()
  guidePath()
}
function download(name: string, value: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }),
  )
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
el('save').onclick = () => download('edits.json', take.edits)
el('export').onclick = () => download('reach-film.json', displayed().film)
inp('load').onchange = async () => {
  const f = inp('load').files?.[0]
  if (!f) return
  try {
    apply(JSON.parse(await f.text()))
  } catch (e) {
    problem(e)
  }
  inp('load').value = ''
}
el('check').onclick = async () => {
  if (busy) return
  busy = true
  stop()
  const host = document.createElement('div')
  const width = Math.min(innerWidth, (innerHeight * w) / h)
  host.className = 'verify'
  host.style.width = width + 'px'
  host.style.height = (width * h) / w + 'px'
  document.body.append(host)
  try {
    const active = displayed()
    const session = await mountTrace(
      host,
      active.film,
      tracePlan(active.film, rig),
    )
    try {
      const frames = []
      for (let i = 0; i < active.rows.length; i++)
        frames.push(await session.seek(i))
      const proof = verifyTake(active, rig, frames)
      evidence.set(proof.source, proof)
      text('message', '')
      fields()
    } finally {
      session.destroy()
    }
  } catch (e) {
    problem(e)
  } finally {
    host.remove()
    busy = false
  }
}
frame = Math.round((range()[0] + range()[1]) / 2) - first
void mount(initial, 1)
