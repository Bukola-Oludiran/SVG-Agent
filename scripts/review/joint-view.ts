import { inspectionControls, type InspectionData } from './inspection-controls'
import type { JointReview } from './joint-check.mts'
const el = (id: string) => document.getElementById(id)!
const select = (id: string) => el(id) as HTMLSelectElement
const proof: JointReview & { inspection?: InspectionData } = JSON.parse(
  el('data').textContent!,
)
const frame = el('frame') as HTMLInputElement,
  dots = el('dots') as HTMLInputElement,
  zoom = select('zoom')
let shot = proof.shots[0]!,
  i = 0,
  timer = 0,
  revision = 0
type Take = (typeof shot.frames)[number]['after']
function button(parent: string, text: string, action: () => void) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = action
  el(parent).append(b)
  return b
}
function stop() {
  clearInterval(timer)
  timer = 0
  el('play').textContent = 'Play'
}
function play() {
  if (timer) return stop()
  timer = window.setInterval(
    () => draw(i + 1),
    1000 / (proof.fps * Number(select('speed').value)),
  )
  el('play').textContent = 'Pause'
}
function go(n: number) {
  stop()
  draw(n)
}
const panel = proof.inspection
  ? inspectionControls(
      proof.inspection,
      proof,
      () => ({ shot: shot.id, index: i }),
      loadShot,
      go,
      stop,
    )
  : undefined
function picture(key: string, take: Take) {
  const img = new Image()
  img.src = 'data:image/jpeg;base64,' + take.image
  return img.decode().then(() => {
    const c = (el(key) as HTMLCanvasElement).getContext('2d')!
    const s = take.strips[Number(zoom.value)]
    const detail = panel?.detail()
    const focus = detail?.focus ?? s?.points[Math.floor(s.points.length / 2)]
    const factor = detail?.factor ?? (focus?.length ? 2.6 : 1)
    const w = proof.width / factor,
      h = proof.height / factor
    const left = Math.min(
        proof.width - w,
        Math.max(0, (focus?.[0] ?? 0) - w / 2),
      ),
      top = Math.min(proof.height - h, Math.max(0, (focus?.[1] ?? 0) - h / 2))
    const sx = img.naturalWidth / proof.width,
      sy = img.naturalHeight / proof.height
    return () => {
      c.drawImage(img, left * sx, top * sy, w * sx, h * sy, 0, 0, 960, 540)
      if (dots.checked && panel) {
        panel.overlay(c, left, top, w, h)
        if (detail) return
      }
      if (dots.checked)
        for (const strip of s ? [s] : take.strips) {
          strip.points.forEach(([x, y], j) => {
            c.beginPath()
            c.arc(
              ((x - left) * 960) / w,
              ((y - top) * 540) / h,
              s ? 4 : 3,
              0,
              2 * Math.PI,
            )
            c.fillStyle = strip.hits[j] ? '#66ffca' : '#ff8937'
            c.fill()
            c.strokeStyle = '#131627'
            c.stroke()
          })
        }
    }
  })
}
function draw(n: number) {
  i = (n + shot.frames.length) % shot.frames.length
  frame.value = String(i)
  const row = shot.frames[i]!,
    token = ++revision
  Promise.all([
    picture('before', row.before),
    picture('after', row.after),
  ]).then((pair) => {
    if (token !== revision) return
    pair.forEach((p) => p())
    el('time').textContent =
      'Frame ' + row.frame + (row.after.reach?.contact ? ' · contact' : '')
    el('status').textContent =
      row.failures.join(' · ') ||
      (shot.id === 'Small turn'
        ? 'Separate take with reduced head movement on both sides.'
        : 'Both drawings use the same motion keys.')
    panel?.update()
    shot.summary.stripCounts.forEach((s, j) => {
      const b = el('stats').children[j] as HTMLButtonElement
      b.setAttribute('aria-pressed', String(Number(zoom.value) === j))
      const count = row.after.strips[j]!
      b.querySelector('b')!.textContent =
        row.before.strips[j]!.count + ' → ' + count.count
      b.classList.toggle('warn', !count.ok)
      b.title =
        count.issue || 'Required overlap ' + s.minimum + ' of ' + s.count
    })
  })
}
function loadShot(k: number) {
  shot = proof.shots[k]!
  Array.from(el('tabs').children).forEach((b, j) =>
    b.setAttribute('aria-pressed', String(k === j)),
  )
  const { summary: s, frames } = shot
  frame.max = String(frames.length - 1)
  el('result').textContent =
    (s.ok ? 'Passed' : 'Check frame ' + s.first) +
    ' · ' +
    frames.length +
    ' frames' +
    (s.contacts
      ? ' · ' +
        s.contacts +
        ' contacts · palm change ' +
        s.maxPalmChange.toFixed(2)
      : ' · pose change ' + s.maxTransformChange.toFixed(3))
  el('lows').textContent = s.lows.length ? 'Button lows' : ''
  for (const low of s.lows)
    button('lows', String(low), () =>
      go(frames.findIndex((r) => r.frame === low)),
    )
  el('stats').replaceChildren()
  zoom.replaceChildren(new Option('Full shot', '-1'))
  s.stripCounts.forEach((strip, j) => {
    zoom.add(new Option(strip.name, String(j)))
    const b = button('stats', strip.name, () => {
      zoom.value = zoom.value === String(j) ? '-1' : String(j)
      draw(i)
    })
    b.append(document.createElement('b'))
    const info = document.createElement('span')
    info.textContent = 'Min ' + strip.after + ' / ' + strip.count
    b.append(info)
  })
  panel?.load(k)
  go(0)
}
proof.shots.forEach((s, k) => button('tabs', s.id, () => loadShot(k)))
el('play').onclick = play
el('prev').onclick = () => go(i - 1)
el('next').onclick = () => go(i + 1)
frame.oninput = () => go(Number(frame.value))
zoom.onchange = dots.onchange = () => draw(i)
select('speed').onchange = () => {
  if (timer) {
    stop()
    play()
  }
}
window.onkeydown = (e) => {
  if (e.target instanceof HTMLSelectElement || e.target === frame) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    go(i + (e.key === 'ArrowLeft' ? -1 : 1))
  }
}
loadShot(0)
