import { createFilm, type FilmController } from '../../src/film/player'
import {
  study,
  review,
  revise,
  takes,
  locked,
  type Sound,
  type Plan,
  type Take,
} from './scene'
import { faces, type P } from './art'
const el = (id: string) => document.getElementById(id)!
const field = (id: string) => el(id) as HTMLInputElement
const btn = (id: string) => el(id) as HTMLButtonElement
const img = (id: string) => el(id) as HTMLImageElement
const boot: { plan: Plan; sound: Sound } = JSON.parse(el('data').textContent!)
const ink = document.querySelector<SVGSVGElement>('#ink')!
let approved = boot.plan,
  shown: ReturnType<typeof study>,
  player: FilmController | undefined,
  active: Take = 'intended',
  playing = false,
  f = 36,
  busy = false
const history: Plan[] = []
let strokes: P[][] = [],
  current: P[] | undefined
function stop() {
  player?.pause()
  playing = false
  btn('play').textContent = 'Play'
}
function status(text: string) {
  el('status').textContent = text
}
function controls() {
  const p = shown.plan
  for (const t of takes)
    btn(t).setAttribute('aria-pressed', String(t === active))
  field('cadence').value = String(p.cadence)
  field('interrupt').value = String(p.interrupt)
  field('end').value = String(p.smear.end)
  el('jump').querySelector('button')!.dataset.f = String(p.interrupt)
  for (const id of parts) field(id).value = String(p.takes[active][id])
  field('intervals').value = JSON.stringify(p.intervals, null, 2)
  const same = shown.revision === review(approved).revision
  btn('accept').disabled = same
  btn('save').disabled = !same
  btn('undo').disabled = !history.length
  img('before').src = approvedContact
  status(
    (same ? 'Approved' : 'Preview') +
      ' · ' +
      active +
      ' · ' +
      p.drawings.length +
      ' custom drawings · ' +
      (approvedContact === img('after').src
        ? 'Identical impact drawing'
        : 'Check impact drawing'),
  )
}
function frame(n: number) {
  f = Math.max(0, Math.min(119, Math.floor(n + 0.00001)))
  field('seek').value = String(f)
  el('clock').textContent = f + ' / 119'
  const row = shown.rows[f]!
  el('result').textContent =
    'Frame ' +
    f +
    ' · ' +
    row.mode +
    ' · ' +
    row.view +
    (locked.includes(f) ? ' · protected' : '') +
    (row.streak ? ' · smear' : '')
  btn('draw').disabled = locked.includes(f)
  if (n >= 120) stop()
}
function closeInk() {
  ink.style.display = 'none'
  ink.replaceChildren()
  document.body.classList.remove('drawing')
  current = undefined
  strokes = []
}
function capture(host: HTMLElement) {
  const svg = host.querySelector('svg')!.cloneNode(true) as SVGSVGElement
  for (const key of ['body', 'face', 'arm'])
    svg
      .querySelector('#' + key)!
      .querySelectorAll(':scope > g')
      .forEach((n) => {
        if ((n as SVGGElement).style.opacity === '0') n.remove()
      })
  svg.removeAttribute('style')
  return (
    'data:image/svg+xml;charset=utf-8,' +
    encodeURIComponent(
      new XMLSerializer().serializeToString(svg).replace(/film-\d+-/g, 'film-'),
    )
  )
}
let approvedContact = ''
async function mount(raw: unknown, take = active, approve = false) {
  stop()
  const result = study(raw, take, boot.sound)
  const host = document.createElement('div')
  host.style.visibility = 'hidden'
  el('stage').append(host)
  let next: FilmController | undefined
  try {
    next = await createFilm(host, result.film, {
      respectReducedMotion: false,
      observeVisibility: false,
      onTime: (t) => {
        if (next && player === next) frame(t * 24)
      },
    })
    await next.seek(61 / 24)
    const still = capture(host)
    await next.seek(f / 24)
    player?.destroy()
    el('stage')
      .querySelectorAll(':scope > div')
      .forEach((n) => {
        if (n !== host) n.remove()
      })
    host.style.visibility = ''
    shown = result
    player = next
    active = take
    if (approve) {
      approved = shown.plan
      approvedContact = still
    }
    img('after').src = still
    closeInk()
    frame(f)
    controls()
  } catch (error) {
    next?.destroy()
    host.remove()
    throw error
  }
}
function act(fn: () => unknown) {
  return async () => {
    if (busy) return
    busy = true
    try {
      await fn()
    } catch (e) {
      status('Rejected · ' + (e instanceof Error ? e.message : String(e)))
      btn('accept').disabled = true
    } finally {
      busy = false
    }
  }
}
const parts = ['head', 'shoulder', 'sleeve'] as const
for (const part of parts) {
  const label = document.createElement('label')
  label.textContent = part[0]!.toUpperCase() + part.slice(1)
  const input = document.createElement('input')
  Object.assign(input, {
    type: 'number',
    id: part,
    min: '.3',
    max: '1.65',
    step: '.01',
  })
  label.append(input)
  el('weights').append(label)
}
function draft() {
  const p = structuredClone(shown.plan)
  p.interrupt = Number(field('interrupt').value)
  p.cadence = Number(field('cadence').value) as 1 | 2
  p.smear.end = Number(field('end').value)
  for (const part of parts) p.takes[active][part] = Number(field(part).value)
  return p
}
for (const name of takes) {
  const b = document.createElement('button')
  b.textContent = name[0]!.toUpperCase() + name.slice(1)
  b.id = name
  b.onclick = act(() => mount(draft(), name))
  el('takes').append(b)
}
async function go(n: number) {
  if (busy || !player) return
  stop()
  closeInk()
  await player.seek(Math.max(0, Math.min(n, 119)) / 24)
}
for (const b of Array.from(
  document.querySelectorAll<HTMLButtonElement>('[data-f]'),
))
  b.onclick = () => go(Number(b.dataset.f))
field('seek').oninput = () => go(Number(field('seek').value))
btn('next').onclick = () => go(f + 1)
btn('prev').onclick = () => go(f - 1)
btn('play').onclick = act(async () => {
  if (!player) return
  if (playing) {
    stop()
    return
  }
  closeInk()
  await player.enableAudio(true)
  if (f >= 119) await player.seek(0)
  playing = true
  btn('play').textContent = 'Pause'
  player.play()
})
btn('preview').onclick = act(() => mount(draft()))
btn('apply').onclick = act(() =>
  mount({ ...draft(), intervals: JSON.parse(field('intervals').value) }),
)
btn('accept').onclick = act(() => {
  history.push(approved)
  approved = shown.plan
  approvedContact = img('after').src
  controls()
})
btn('cancel').onclick = act(() => mount(approved))
btn('undo').onclick = act(async () => {
  await mount(history.at(-1)!, active, true)
  history.pop()
  controls()
})
btn('restore').onclick = act(async () => {
  const prior = approved
  await mount(boot.plan, 'intended', true)
  history.push(prior)
  controls()
})
for (const id of [...parts, 'intervals', 'end', 'interrupt', 'cadence', 'view'])
  field(id).oninput = () => {
    btn('accept').disabled = true
    status('Preview to check this edit')
  }
for (const name of Object.keys(faces))
  (el('view') as HTMLSelectElement).add(new Option(name, name))
btn('draw').onclick = () => {
  stop()
  closeInk()
  document.body.classList.add('drawing')
  ink.style.display = 'block'
  field('view').value = shown.rows[f]!.view
  btn('accept').disabled = true
  status('Ink is local to frame ' + f)
}
function point(e: PointerEvent) {
  const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
    ink.getScreenCTM()!.inverse(),
  )
  const r = shown.rows[f]!
  const a = (-r.tilt * Math.PI) / 180,
    dx = p.x - r.hx,
    dy = p.y - r.hy
  return [
    Math.round(dx * Math.cos(a) - dy * Math.sin(a)),
    Math.round(dx * Math.sin(a) + dy * Math.cos(a)),
  ] as P
}
ink.onpointerdown = (e) => {
  ink.setPointerCapture(e.pointerId)
  const r = shown.rows[f]!
  current = [point(e)]
  const path = document.createElementNS(
    'http://www.w3.org/2000/svg',
    'polyline',
  )
  path.setAttribute(
    'transform',
    'translate(' + r.hx + ' ' + r.hy + ') rotate(' + r.tilt + ')',
  )
  path.setAttribute('fill', 'none')
  path.setAttribute('stroke', '#251934')
  path.setAttribute('stroke-width', '5')
  path.setAttribute('stroke-linecap', 'round')
  ink.append(path)
}
ink.onpointermove = (e) => {
  if (!current || current.length >= 1024) return
  current.push(point(e))
  ink.lastElementChild!.setAttribute('points', current.join(' '))
}
ink.onpointerup = () => {
  if (current && current.length > 1) strokes.push(current)
  else ink.lastElementChild?.remove()
  current = undefined
}
btn('erase').onclick = () => {
  strokes.pop()
  ink.lastElementChild?.remove()
}
btn('replace').onclick = act(() => {
  const old = shown.plan.drawings.find((d) => d.frame === f)
  return mount(
    revise(shown.plan, shown.revision, f, field('view').value, [
      ...(old?.ink ?? []),
      ...strokes,
    ]).plan,
  )
})
field('open').onchange = act(async () => {
  const file = field('open').files?.[0]
  field('open').value = ''
  if (file) await mount(JSON.parse(await file.text()))
})
btn('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(approved, null, 2)], { type: 'application/json' }),
  )
  a.download = 'brake.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
closeInk()
void act(() => mount(approved, active, true))()
