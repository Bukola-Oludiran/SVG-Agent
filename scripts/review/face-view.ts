import type { FaceReview } from './face-check.mts'
import type { FacePlan } from '../../src/characters/face-coverage'
const el = (id: string) => document.getElementById(id)!
const btn = (id: string) => el(id) as HTMLButtonElement
const image = (id: string) => el(id) as HTMLImageElement
const text = (id: string, value: string) => (el(id).textContent = value)
const pressed = (id: string, value: boolean) =>
  btn(id).setAttribute('aria-pressed', String(value))
const { proof, plan, fps }: { proof: FaceReview; plan: FacePlan; fps: number } =
  JSON.parse(el('data').textContent!)
el('data').remove()
const draft = structuredClone(plan)
const tracks = plan.patches.flatMap((p, i) =>
  p.shots.map((shot) => ({
    i,
    shot,
    id: p.id,
    frames: proof.frames
      .filter((r) => r.shot === shot)
      .map((f) => ({ ...f, face: f.faces.find((a) => a.id === p.id)! })),
  })),
)
let active = 0,
  index = 0,
  timer = 0,
  editing = false,
  hidden = false
const track = () => tracks[active]!
const patch = () => draft.patches[track().i]!
const sample = () => track().frames[index]!
const seek = el('seek') as HTMLInputElement
const overlay = el('overlay') as unknown as SVGSVGElement
let dragging = -1
const title = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
text(
  'result',
  (proof.ok ? 'CHECKS PASSED' : 'REVIEW REQUIRED') +
    '　/　' +
    proof.frames.length +
    ' FRAMES',
)
el('result').classList.add(proof.ok ? 'good' : 'bad')
function stop() {
  clearInterval(timer)
  timer = 0
  text('play', 'Play')
}
function select(n: number) {
  stop()
  active = n
  const t = track()
  tracks.forEach((_, i) => pressed('track' + i, i === n))
  text('actor', t.shot + '　/　' + title(t.id))
  seek.max = String(t.frames.length - 1)
  el('track').replaceChildren()
  t.frames.forEach((f, i) => {
    const b = document.createElement('button')
    b.className = f.ok ? f.face.state : 'fail'
    b.title = 'Frame ' + f.frame + ' · ' + f.face.state
    b.setAttribute('aria-label', b.title)
    b.onclick = () => step(i)
    el('track').append(b)
  })
  for (const name of ['open', 'half', 'closed', 'fail']) {
    const target = t.frames.findIndex((f) =>
      name === 'fail' ? !f.ok : f.face.state === name,
    )
    btn(name).disabled = target < 0
    btn(name).onclick = () => step(target)
  }
  const first = t.frames.findIndex((f) => !f.ok)
  const open = t.frames
    .filter((f) => f.face.state === 'open')
    .sort((a, b) => b.face.edits - a.face.edits)[0]
  show(first >= 0 ? first : Math.max(0, t.frames.indexOf(open!)))
}
tracks.forEach((t, i) => {
  const b = document.createElement('button')
  b.id = 'track' + i
  b.textContent = title(t.id) + ' · ' + t.shot
  b.onclick = () => select(i)
  el('shots').append(b)
})
function coords() {
  const p = patch().backing
  const result = [{ row: p.start as number[], i: 0, end: true }]
  for (const s of p.segments)
    for (let i = 1; i < s.length; i += 2)
      result.push({ row: s as unknown as number[], i, end: i === s.length - 2 })
  return result
}
function transform() {
  const { matrix, crop } = sample().face
  return new DOMMatrix()
    .translate(-crop.x, -crop.y)
    .multiply(new DOMMatrix(matrix))
}
function draw() {
  overlay.style.display = editing ? 'block' : 'none'
  el('pair').classList.toggle('editing', editing)
  btn('reset').disabled =
    JSON.stringify(patch()) === JSON.stringify(plan.patches[track().i])
  const changed = JSON.stringify(draft) !== JSON.stringify(plan)
  text(
    'edits',
    changed
      ? 'Unverified draft. Save patches and run face-patch on source.json to render and check the changes.'
      : '',
  )
  text(
    'hint',
    editing
      ? 'Drag a white point or a gold curve handle. The dashed rectangle marks required skin. Results refer to the saved render.'
      : 'Compare the skin behind the nose. Hide eyes to check for a leak. The colored timeline shows each eyelid pose.',
  )
  if (!editing) return
  const { w, h } = sample().face.crop
  overlay.setAttribute('viewBox', '0 0 ' + w + ' ' + h)
  const m = transform()
  const p = patch().backing
  const path =
    'M' +
    p.start.join(' ') +
    p.segments.map(([op, ...v]) => op + v.join(' ')).join('') +
    'Z'
  const [l, t, r, b] = patch().skin
  const unit = w / Math.hypot(m.a, m.b)
  const handles = coords()
    .map(
      ({ row, i, end }, k) =>
        `<circle data-idx="${k}" cx="${row[i]}" cy="${row[i + 1]}" r="${unit * 0.009}" stroke="#191826" fill="${end ? '#fff' : '#ffd277'}" />`,
    )
    .join('')
  overlay.innerHTML = `<g transform="${m.toString()}" stroke-width="${unit * 0.0028}"><path d="${path}" fill="#02a89c" fill-opacity=".5" stroke="#072939"/><rect x="${l}" y="${t}" width="${r - l}" height="${b - t}" fill="none" stroke="#fff" stroke-dasharray="2 2"/>${handles}</g>`
}
overlay.onpointerdown = (e) => {
  const key = (e.target as SVGElement).dataset.idx
  if (key === undefined) return
  stop()
  dragging = Number(key)
  overlay.setPointerCapture(e.pointerId)
}
overlay.onpointermove = (e) => {
  if (dragging < 0) return
  const { row, i } = coords()[dragging]!
  const q = new DOMPoint(e.clientX, e.clientY)
    .matrixTransform(overlay.getScreenCTM()!.inverse())
    .matrixTransform(transform().inverse())
  row[i] = Math.round(q.x * 10) / 10
  row[i + 1] = Math.round(q.y * 10) / 10
  draw()
}
overlay.onlostpointercapture = () => {
  dragging = -1
}
function show(n: number) {
  const frames = track().frames
  index = Math.min(frames.length - 1, Math.max(0, n))
  seek.value = String(index)
  const f = sample(),
    v = f.face
  image('before').src = v.crops[0]!
  image('after').src = v.crops[hidden ? 2 : 1]!
  text('a', editing ? 'Backing draft' : 'Original drawing')
  text('b', hidden ? 'Repaired · eyes hidden' : 'Repaired drawing')
  text('pose', v.state === 'half' ? 'HALF-LIDDED' : v.state.toUpperCase())
  text('counter', 'FRAME ' + f.frame + '　/　' + fps + ' FPS')
  btn('prev').disabled = !index
  btn('next').disabled = index === frames.length - 1
  el('track').querySelector('.selected')?.classList.remove('selected')
  el('track').children[index]!.classList.add('selected')
  el('metrics').replaceChildren()
  const metric = (s: string, value: string, bad: boolean) => {
    const cell = document.createElement('span'),
      b = document.createElement('b')
    b.className = bad ? 'bad' : 'good'
    b.textContent = value
    cell.append(s, b)
    el('metrics').append(cell)
  }
  metric('Skin leaks', v.leak + ' / ' + v.interior, v.leak > 0)
  metric('Missed skin', v.missing + ' px', !!v.missing)
  for (const a of v.protectedAreas)
    metric(a.name, a.changed + ' px changed', !!a.changed)
  metric('Outside repair', f.outside + ' px', !!f.outside)
  if (!v.valid || !v.visible) metric('Pose', 'Unverified', true)
  draw()
}
function step(i: number) {
  stop()
  show(i)
}
seek.oninput = () => step(Number(seek.value))
btn('prev').onclick = () => step(index - 1)
btn('next').onclick = () => step(index + 1)
btn('play').onclick = () => {
  if (timer) return stop()
  if (editing) btn('edit').click()
  text('play', 'Pause')
  timer = window.setInterval(
    () => show((index + 1) % track().frames.length),
    1000 / fps,
  )
}
btn('edit').onclick = () => {
  editing = !editing
  pressed('edit', editing)
  step(index)
}
btn('hidden').onclick = () => {
  hidden = !hidden
  pressed('hidden', hidden)
  step(index)
}
btn('reset').onclick = () => {
  draft.patches[track().i] = structuredClone(plan.patches[track().i]!)
  step(index)
}
btn('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(draft, null, 2)], { type: 'application/json' }),
  )
  a.download = 'patches.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 2000)
}
document.onkeydown = (e) => {
  if (e.target === seek) return
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault()
    step(index + (e.key === 'ArrowRight' ? 1 : -1))
  }
}
select(0)
