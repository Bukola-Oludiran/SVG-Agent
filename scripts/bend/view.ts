import { approveDrawing } from '../../src/characters/breakdowns'
import { plan, scene, svg, sweep, type Plan, points } from './scene'
import { bendSheet, bindBend, poseBend } from '../../src/motion/bend'
import type { Point } from '../../src/illustration/art'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const status = (s: string) => (el('status').textContent = s)
const part = () => input('part').value as 'elbow' | 'knee'
const original = plan.parse(JSON.parse(el('data').textContent!))
let p = original,
  f = 0,
  timer = 0
const history: Plan[] = []
const keys = (v: Plan) => bendSheet({ keys: v.keys, overrides: v.overrides })
let rows = keys(p)
const controls = {
  compression: 'Inner compression',
  stretch: 'Outer stretch',
  falloff: 'Falloff',
  perspective: 'Perspective',
  guideLimit: 'Width tolerance',
}
const fields = Object.keys(controls) as (keyof typeof controls)[]
el('controls').innerHTML = fields
  .map(
    (k) =>
      `<label>${controls[k]}<output id="${k}Value"></output><input aria-label="${controls[k]}" id="${k}" type="range" step="0.01" min="${k === 'perspective' ? 0.65 : k === 'guideLimit' ? 0.01 : 0}" max="${k === 'perspective' ? 1.25 : k === 'guideLimit' ? 0.5 : 1}"></label>`,
  )
  .join('')
const field = (k: keyof typeof controls) => (k === 'guideLimit' ? 'guide' : k)
function sync() {
  const b = p[part()]
  for (const k of fields) {
    const s = b[field(k)].toFixed(2)
    input(k).value = s
    el(k + 'Value').textContent = s
  }
  input('front').checked = b.foldAbove
  input('frame').max = String(rows.length - 1)
  ;(el('undo') as HTMLButtonElement).disabled = !history.length
}
function render(v = p) {
  const b = v[part()],
    row = rows[f]!,
    { art } = scene(v, row)
  const pose = poseBend(bindBend(b), row.angle, f)
  const world = ([u, w]: Point): Point => [
    b.pivot[0] + (b.mirror ? w : -w),
    b.pivot[1] + u,
  ]
  const node = (i: number) => world(pose.point(i * 6, row.angle > 0 ? 0 : 4))
  const guides = input('guide').checked
    ? pose.sections
        .map(
          (_, i) =>
            `<polyline points="${points([world(pose.point(i, 0)), world(pose.point(i, 4))])}" stroke="#eee" fill="none"/>`,
        )
        .join('')
    : ''
  const handles =
    input('edit').checked && Math.abs(row.angle) >= 10
      ? [1, 2, 3]
          .map(
            (i) =>
              `<circle data-node="${i}" cx="${node(i)[0]}" cy="${node(i)[1]}" r="10" fill="#fff" stroke="#0e243a" stroke-width="4"/>`,
          )
          .join('')
      : ''
  el('screen').innerHTML = svg(art + guides + handles)
  input('frame').value = String(f)
  el('read').textContent =
    f +
    ' / ' +
    (rows.length - 1) +
    '   ·   ' +
    row.angle.toFixed(1) +
    '°' +
    (row.override ? ' · ' + row.override.view + ' fold override' : '')
  el('metric').textContent =
    'Peak width change here is ' +
    (100 * pose.loss).toFixed(1) +
    '%. Limit ' +
    (100 * b.guide).toFixed(0) +
    '%.' +
    (b.correction
      ? ' Correction at ' +
        b.correction.at.toFixed(1) +
        '° from ' +
        b.correction.from.toFixed(1) +
        '° to ' +
        b.correction.to.toFixed(1) +
        '°.'
      : '')
}
function stop() {
  clearInterval(timer)
  timer = 0
  el('play').textContent = 'Play'
}
function apply(raw: unknown, undo = false) {
  stop()
  try {
    const v = plan.parse(raw),
      next = keys(v)
    for (const part of [v.elbow, v.knee]) {
      const rig = bindBend(part)
      for (const r of next) poseBend(rig, r.angle, r.frame)
    }
    if (undo) history.pop()
    else {
      history.push(p)
      if (history.length > 32) history.shift()
    }
    p = v
    rows = next
    f = Math.min(f, rows.length - 1)
    status(rows.length + ' frames checked · both bindings')
  } catch (e) {
    status('Kept previous plan. ' + String(e))
  }
  sync()
  render()
}
const edit = (fn: (b: Plan['elbow']) => void) => {
  const v = structuredClone(p)
  fn(v[part()])
  apply(v)
}
for (const k of fields) {
  input(k).oninput = () => (el(k + 'Value').textContent = input(k).value)
  input(k).onchange = () => edit((b) => (b[field(k)] = Number(input(k).value)))
}
input('front').onchange = () =>
  edit((b) => (b.foldAbove = input('front').checked))
el('clear').onclick = () => edit((b) => delete b.correction)
el('undo').onclick = () => apply(history.at(-1), true)
el('reset').onclick = () => apply(original)
input('part').onchange = () => {
  sync()
  render()
}
input('guide').onchange = () => render()
input('edit').onchange = () => {
  input('ink').checked = false
  stop()
  if (input('edit').checked && Math.abs(rows[f]!.angle) < 10) jump(true)
  status(
    'Drag a white point to set a correction at this angle. This replaces the previous correction on this limb.',
  )
  render()
}
function jump(max: boolean) {
  stop()
  f = rows.reduce((a, b) =>
    (max ? a.angle > b.angle : a.angle < b.angle) ? a : b,
  ).frame
  render()
}
el('peak').onclick = () => jump(true)
el('reverse').onclick = () => jump(false)
el('rest').onclick = () => {
  stop()
  f = rows.findIndex((r) => r.angle === 0)
  if (f < 0) f = 0
  render()
}
input('frame').oninput = () => {
  stop()
  f = Number(input('frame').value)
  render()
}
el('play').onclick = () => {
  if (timer) return stop()
  input('edit').checked = false
  input('ink').checked = false
  el('play').textContent = 'Pause'
  const start = performance.now(),
    first = f
  timer = window.setInterval(() => {
    f = (first + Math.floor((performance.now() - start) * 0.024)) % rows.length
    render()
  }, 1000 / 24)
}
const screen = el('screen')
input('ink').onchange = () => {
  stop()
  input('edit').checked = false
  status(
    'Draw a closed fold on the selected limb. This replaces the fold on this frame only.',
  )
  render()
}
el('erase').onclick = () =>
  apply({ ...p, overrides: p.overrides.filter((o) => o.frame !== f) })
function drawFold(e: PointerEvent) {
  stop()
  const b = p[part()],
    shape = document.getElementById(
      b.id + '-' + f + '-skin',
    ) as SVGPathElement | null
  if (!shape) return
  const matrix = shape.getScreenCTM()!.inverse()
  const line: Point[] = []
  const cursor = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'polygon',
  )
  cursor.setAttribute('fill', '#13233b')
  cursor.setAttribute('stroke', '#ffffff')
  shape.parentElement!.appendChild(cursor)
  screen.setPointerCapture(e.pointerId)
  const add = (event: PointerEvent) => {
    const q = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix)
    if (!shape.isPointInFill(q) || line.length >= 512) return
    line.push([q.x, q.y])
    cursor.setAttribute('points', points(line))
  }
  add(e)
  screen.onpointermove = add
  screen.onlostpointercapture = () => {
    screen.onpointermove = null
    if (line.length < 3) {
      status('Draw inside the selected limb.')
      render()
      return
    }
    const override = approveDrawing({ frame: f, view: b.id, ink: [line] })
    apply({
      ...p,
      overrides: [...p.overrides.filter((o) => o.frame !== f), override],
    })
  }
}

screen.onpointerdown = (e) => {
  if (input('ink').checked) return drawFold(e)
  const i = Number((e.target as SVGElement).dataset.node)
  if (!i) return
  stop()
  const angle = rows[f]!.angle,
    b = p[part()],
    a = poseBend(bindBend(b), angle, f)
  const [x, y] = a.point(6 * i, angle > 0 ? 0 : 4),
    [u, v] = a.point(6 * i, 2),
    norm = Math.hypot(x - u, y - v)
  const scale = 1280 / screen.clientWidth,
    old = b.correction?.offsets.map((t) => t * a.gain) ?? [0, 0, 0, 0, 0]
  let draft = p
  screen.setPointerCapture(e.pointerId)
  screen.onpointermove = (ev) => {
    const dx = (ev.clientY - e.clientY) * scale,
      dy = (ev.clientX - e.clientX) * scale * (b.mirror ? 1 : -1)
    const offsets = [...old]
    offsets[i] = old[i]! + (dx * (x - u) + dy * (y - v)) / norm / b.perspective
    const next = structuredClone(p),
      width = Math.min(35, Math.abs(angle) * 0.8, 150 - Math.abs(angle))
    next[part()].correction = {
      at: angle,
      from: angle - width,
      to: angle + width,
      offsets,
    }
    try {
      render(next)
      draft = next
      status('Release to check all frames')
    } catch (err) {
      status(String(err))
    }
  }
  screen.onlostpointercapture = () => {
    screen.onpointermove = null
    if (draft !== p) apply(draft)
    else render()
  }
}
function save(name: string, value: unknown) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(
    new Blob([JSON.stringify(value)], { type: 'application/json' }),
  )
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1500)
}
el('film').onclick = () => {
  stop()
  try {
    save('sweep.film.json', sweep(p).film)
  } catch (err) {
    status(String(err))
  }
}
el('save').onclick = () => save('bend.json', p)
input('load').onchange = async () => {
  const file = input('load').files?.[0]
  if (!file) return
  try {
    apply(JSON.parse(await file.text()))
  } catch (err) {
    status(String(err))
  }
  input('load').value = ''
}
sync()
jump(true)
status(rows.length + ' frames · 24 fps · drag the timeline to inspect a bend')
