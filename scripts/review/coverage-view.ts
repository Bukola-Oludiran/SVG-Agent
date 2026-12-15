import type { CoverageTake } from './coverage-cli.mts'
import type { CoverageCheck } from '../../src/film/coverage'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const button = (id: string) => el(id) as HTMLButtonElement
const text = (id: string, s: string) => (el(id).textContent = s)
const {
  takes,
  plan,
}: { takes: CoverageTake[]; plan: { checks: CoverageCheck[] } } = JSON.parse(
  el('data').textContent!,
)
el('data').remove()
const focusTake = el('focus') as HTMLSelectElement
const label = (i: number) => 'Take ' + String.fromCharCode(i + 65)
let k = 0,
  at = 0,
  timer = 0,
  serial = 0
const check = (i = 0) => takes[i]!.checks[k]!
const rows = () => check().frames
const focused = () => check(Number(focusTake.value))
const scrub = input('scrub')
takes.forEach((t, i) => {
  focusTake.add(new Option(label(i), String(i)))
  const article = document.createElement('article')
  article.innerHTML = `<div class="head"><strong id="take${i}"></strong><span class="state" id="status${i}"></span></div><canvas id="crop${i}"></canvas><div class="detail"><div class="reason" id="reason${i}"></div><div class="stats">${['Pivot gap', 'Fill overlap', 'Exposed', 'Paint change'].map((name, m) => `<div><small>${name}</small><span id="m${i}-${m}"></span></div>`).join('')}</div><div class="summary" id="summary${i}"></div></div>`
  el('takes').append(article)
  const badge = document.createElement('div')
  badge.className = 'num ' + (t.ok ? 'pass' : 'fail')
  badge.textContent =
    label(i) +
    '　' +
    t.checks.filter((c) => c.summary.ok).length +
    ' / ' +
    t.checks.length +
    ' CHECKS PASSED'
  el('total').append(badge)
})
text(
  'hash',
  takes.map((t, i) => label(i) + ' · ' + t.sourceHash.slice(0, 10)).join('　'),
)
plan.checks.forEach((c, i) => {
  const b = document.createElement('button')
  b.id = 'choice' + i
  const n = document.createElement('b')
  n.textContent = String(i + 1).padStart(2, '0')
  b.append(n, c.id)
  b.onclick = () => select(i)
  el('checks').append(b)
})
function stop() {
  clearInterval(timer)
  timer = 0
  text('play', 'Play')
}
function jump(frame?: number) {
  stop()
  show(
    Math.max(
      0,
      rows().findIndex((r) => r.frame === frame),
    ),
  )
}
function select(index: number) {
  k = index
  plan.checks.forEach((_, i) =>
    button('choice' + i).setAttribute('aria-pressed', String(k === i)),
  )
  const c = plan.checks[k]!
  text(
    'title',
    c.shot.toUpperCase() + '　 /　 ' + (c.end - c.start) + ' FRAMES',
  )
  text(
    'targets',
    c.front.target +
      ' over ' +
      c.under.target +
      '　·　Minimum overlap ' +
      Math.round(100 * c.minOverlap) +
      '%',
  )
  scrub.max = String(rows().length - 1)
  el('bars').replaceChildren()
  takes.forEach((t, i) => {
    const div = document.createElement('div')
    div.className = 'track'
    const { summary: s, frames } = check(i)
    for (const [j, r] of frames.entries()) {
      const cell = document.createElement('button')
      cell.className = r.status
      cell.title = label(i) + ' · ' + r.projectFrame + ' · ' + r.reason
      cell.setAttribute('aria-label', cell.title)
      cell.onclick = () => {
        stop()
        show(j)
      }
      div.append(cell)
    }
    el('bars').append(div)
    const f = frames.find((r) => r.frame === s.first)
    text(
      'summary' + i,
      s.ok
        ? 'All ' +
            frames.length +
            ' frames reviewed · ' +
            frames.filter((r) => r.status === 'allowed').length +
            ' allowed openings'
        : (f
            ? 'First failure at ' +
              f.projectFrame +
              ' · ' +
              s.failed +
              ' failed (' +
              s.seconds.toFixed(2) +
              ' s) · '
            : '') +
            s.unverified +
            ' unverified',
    )
    text('take' + i, label(i) + '　/　' + t.fps + ' fps')
  })
  focusTake.value = '0'
  const s = focused().summary
  jump(s.worst ?? s.firstUnknown ?? rows()[0]!.frame)
}
function show(index: number) {
  const token = ++serial
  at = Math.max(0, Math.min(rows().length - 1, index))
  scrub.value = String(at)
  const summary = focused().summary
  button('first').disabled = summary.first === undefined
  button('worst').disabled = summary.worst === undefined
  button('unknown').disabled = summary.firstUnknown === undefined
  button('prev').disabled = at === 0
  button('next').disabled = at === rows().length - 1
  text(
    'time',
    'SHOT ' +
      rows()[at]!.shotFrame +
      '　·　' +
      (at + 1) +
      ' / ' +
      rows().length,
  )
  input('hide').disabled = takes.some((_, i) => !check(i).frames[at]!.hidden)
  if (input('hide').disabled) input('hide').checked = false
  takes.forEach((_, i) => {
    const r = check(i).frames[at]!
    const track = el('bars').children[i]!
    track.querySelector('.active')?.classList.remove('active')
    track.children[at]!.classList.add('active')
    text('status' + i, 'F ' + r.projectFrame + '　·　' + r.status)
    el('status' + i).className = 'state ' + r.status
    text(
      'reason' + i,
      input('hide').checked ? 'Underlying part hidden · ' + r.reason : r.reason,
    )
    const fmt = (n?: number) => (n === undefined ? '—' : n + ' px')
    const metrics = [
      r.pivotPx === undefined ? '—' : r.pivotPx.toFixed(3) + ' px',
      r.overlap === undefined ? '—' : (r.overlap * 100).toFixed(1) + '%',
      fmt(r.uncoveredPx),
      r.changed === undefined ? '—' : r.changed + ' / ' + r.samples,
    ]
    metrics.forEach((s, m) => text('m' + i + '-' + m, s))
    const image = new Image()
    const canvas = el('crop' + i) as HTMLCanvasElement
    canvas.setAttribute(
      'aria-label',
      label(i) + ' frame ' + r.projectFrame + ' · ' + r.reason,
    )
    image.onload = () => {
      if (token !== serial) return
      canvas.width = image.width * 2
      canvas.height = image.height * 2
      const ctx = canvas.getContext('2d')!
      ctx.scale(2, 2)
      ctx.drawImage(image, 0, 0)
      if (!input('overlay').checked) return
      const size = Math.max(1.5, image.width / 120)
      for (const [j, [x, y]] of r.points.entries()) {
        const h = r.hits[j]
        ctx.beginPath()
        ctx.arc(x - r.clip.x + 0.5, y - r.clip.y + 0.5, size, 0, Math.PI * 2)
        ctx.fillStyle = !h
          ? '#ffce66'
          : !h.front ||
              h.layer !== 'front' ||
              h.delta > 8 ||
              (!h.under && plan.checks[k]!.minOverlap > 0)
            ? '#ff7850'
            : '#67f4cf'
        ctx.fill()
      }
    }
    image.src =
      'data:image/png;base64,' + (input('hide').checked ? r.hidden : r.image)
  })
}
focusTake.onchange = () => show(at)
for (const id of ['hide', 'overlay']) input(id).onchange = () => show(at)
button('first').onclick = () => jump(focused().summary.first)
button('worst').onclick = () => jump(focused().summary.worst)
button('unknown').onclick = () => jump(focused().summary.firstUnknown)
const step = (i: number) => {
  stop()
  show(i)
}
button('prev').onclick = () => step(at - 1)
button('next').onclick = () => step(at + 1)
scrub.oninput = () => step(Number(scrub.value))
document.onkeydown = (e) => {
  if (e.target instanceof HTMLSelectElement || e.target === scrub) return
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    step(at + (e.key === 'ArrowLeft' ? -1 : 1))
  }
}
button('play').onclick = () => {
  if (timer) return stop()
  text('play', 'Pause')
  timer = window.setInterval(
    () => show((at + 1) % rows().length),
    1000 / takes[0]!.fps,
  )
}
select(0)
