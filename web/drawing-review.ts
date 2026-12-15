/// <reference types="vite/client" />
import { relay } from '../examples/illustration/phase-6/relay'
import {
  keyOutline,
  inspectDrawings,
  bakeDrawings,
  reviseDrawing,
  type DrawingReview,
  type DrawingEdit,
} from '../src/characters/drawing-interval'
import { compileMotion } from '../src/motion/core'
import { svgRenderer } from '../src/motion/svg-player'
import { sanitizeSvg } from '../src/motion/svg-import'
import css from './drawing-review.css?inline'

document.body.innerHTML = `<style>${css}</style>
<header><b>Drawing intervals</b><small>SVG-Agent　 /　 Motion Studio</small><span></span>
<button id="open">Open plan</button><input hidden type="file" id="file" accept=".json">
<button id="save">Save plan</button><button id="export" class="primary">Export project</button></header>
<main><section>
<div id="stage"><div id="art"></div><svg id="overlay" hidden></svg></div>
<nav><button class="primary" id="play">Play</button><button id="prev" aria-label="Previous frame">‹</button><button id="next" aria-label="Next frame">›</button><input id="scrub" aria-label="Frame" type="range" min="0" step="1"><output id="count"></output></nav>
<div id="strip"></div></section>
<aside>
<div class="row"><h3>Timing</h3><span></span><button id="undo">Undo</button><button id="reset">Reset</button></div>
<div id="takes" class="row"><button id="a">A · Frame 23</button><button id="b">B · Frame 29</button></div>
<label>Part<select id="part"></select></label>
<label>Interval<select id="span"></select></label>
<label>Spacing<select id="spacing"><option>linear</option><option>smooth</option><option>early</option><option>late</option></select></label>
<div class="row">Arc X<input type="number" aria-label="Arc X" id="dx">Y<input type="number" aria-label="Arc Y" id="dy"><button id="guide">Apply</button></div>
<label>Breakdown<select id="beat"></select></label>
<div class="row">Frame<input type="number" aria-label="Breakdown frame" id="when"><button id="move">Retime</button><button id="insert">Insert here</button></div>
<h3>Correspondence</h3>
<label><input id="show" type="checkbox"> Show landmarks　<span></span></label>
<small id="legend" hidden>Mint · First key　 Coral · Second key</small>
<div id="status"></div><div id="issue"></div><div id="error" role="alert"></div>
<button id="confirm" hidden>Confirm match</button><button id="swap" hidden>Hold to next drawing</button>
</aside></main>`
const get = (id: string) => document.getElementById(id)!
const field = (id: string) => get(id) as HTMLInputElement
const on = (id: string, fn: () => void, event = 'click') => get(id).addEventListener(event, () => safe(fn))
const display = (id: string, text: string) => {
  get(id).textContent = text
}
const options = (id: string, items: string[], old: string) => {
  const select = get(id) as HTMLSelectElement
  select.replaceChildren(
    ...items.map((s, i) => new Option(s, s, false, s === old || (!items.includes(old) && i === 0))),
  )
}
function safe(fn: () => void) {
  display('error', '')
  try {
    fn()
  } catch (err) {
    display('error', String(err))
  }
}
let review: DrawingReview,
  frame = 0,
  playing = false,
  token = 0
let baked: ReturnType<typeof bakeDrawings> | undefined
let renderer: ReturnType<typeof svgRenderer> | undefined, clock: ReturnType<typeof compileMotion> | undefined
const root = get('art').attachShadow({ mode: 'open' })
const history: DrawingReview[] = []
const current = () => review.plan.parts.find((p) => p.id === field('part').value)!
const index = () => Math.max(0, (get('span') as HTMLSelectElement).selectedIndex)
function pause() {
  playing = false
  cancelAnimationFrame(token)
  display('play', 'Play')
}
function draw(f: number) {
  const { frames, fps } = review.plan.sheet
  frame = Math.max(0, Math.min(frames - 1, f))
  field('scrub').value = String(frame)
  display('count', frame + ' / ' + (frames - 1))
  if (clock) renderer?.render(clock.sample(frame / fps))
  for (const b of Array.from(get('strip').children))
    b.classList.toggle('active', Number((b as HTMLElement).dataset.frame) === frame)
}
function overlay() {
  const o = get('overlay'),
    enabled = field('show').checked || !baked
  o.toggleAttribute('hidden', !enabled)
  get('legend').hidden = !enabled
  if (!enabled) return
  const [a, b] = current().keys.slice(index(), index() + 2)
  if (!a || !b) return
  const box =
    new DOMParser()
      .parseFromString(review.plan.svg, 'image/svg+xml')
      .documentElement.getAttribute('viewBox') ?? '0 0 1280 720'
  o.setAttribute('viewBox', box)
  const lines = [a, b]
    .map((key, i) => {
      const d = keyOutline(current(), key)
      return d
        ? '<path d="' + d + '" fill="none" stroke="' + (i ? '#ff825c' : '#49ffcf') + '" stroke-width="4"/>'
        : ''
    })
    .join('')
  const fault = review.issues[0]
  const selected = fault?.part === current().id && fault.start === a.frame
  field('confirm').disabled = field('swap').disabled = !selected
  // Place labels in free rows and keep the renamed pair legible on dense cheeks.
  const labels: { x: number; y: number; width: number }[] = []
  const pair = a.nodes
    .map((n) => {
      const m = b.nodes.find((v) => v.id === n.id) ?? b.nodes.find((v) => v.role === n.role)
      const [x, y] = n.p
      const name = n.id + (m && m.id !== n.id ? ' → ' + m.id : '')
      const label = { x: x + 9, y: y - 10, width: 11 * name.length }
      while (
        labels.some(
          (other) =>
            Math.abs(other.y - label.y) < 24 &&
            other.x < label.x + label.width &&
            label.x < other.x + other.width,
        )
      )
        label.y -= 24
      labels.push(label)
      const connection = m
        ? `<path d="M${x} ${y}L${m.p.join(' ')}" stroke="white" stroke-width="2"/><circle cx="${m.p[0]}" cy="${m.p[1]}" r="8" fill="#ff825c"/>`
        : ''
      return (
        connection +
        `<circle cx="${x}" cy="${y}" r="7" fill="#49ffcf"/><text x="${label.x}" y="${label.y}" fill="white" stroke="#101922" stroke-width="5" paint-order="stroke" font-size="17">${name}</text>`
      )
    })
    .join('')
  o.innerHTML = lines + pair
}
function interval() {
  const p = current(),
    a = p.keys[index()]!,
    b = p.keys[index() + 1]!
  field('spacing').value = a.spacing ?? p.spacing
  field('dx').value = String(a.arc[0])
  field('dy').value = String(a.arc[1])
  field('guide').disabled = a.swap
  get('strip').replaceChildren()
  const mid = Math.floor((a.frame + b.frame) / 2)
  if (renderer && clock)
    for (const f of new Set([
      a.frame,
      Math.max(a.frame, mid - 1),
      mid,
      Math.min(mid + 1, b.frame),
      b.frame,
    ])) {
      renderer.render(clock.sample(f / review.plan.sheet.fps))
      const img = new Image(),
        btn = document.createElement('button')
      img.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(new XMLSerializer().serializeToString(root.querySelector('svg')!))
      const k = p.keys.find((k) => k.frame === f)
      btn.append(img, (k ? (k.breakdown ? 'Breakdown' : 'Key') : f === mid ? 'Midpoint' : 'Frame') + ' ' + f)
      btn.dataset.frame = String(f)
      btn.onclick = () => {
        pause()
        draw(f)
      }
      get('strip').append(btn)
    }
  overlay()
  draw(frame)
}
function spans(start?: number) {
  const keys = current().keys
  const i = Math.max(0, keys.slice(0, -1).filter((k) => k.frame <= (start ?? frame)).length - 1)
  const labels = keys
    .slice(0, -1)
    .map((k, i) => k.frame + ' – ' + keys[i + 1]!.frame + (k.swap ? ' · swap' : ''))
  options('span', labels, labels[i]!)
  interval()
}
function beat() {
  const k = review.plan.parts.flatMap((p) => p.keys).find((k) => k.breakdown === field('beat').value)
  field('when').value = k ? String(k.frame) : ''
}
function show(next: DrawingReview, record = true) {
  const issue = next.issues[0]
  const output = issue ? undefined : bakeDrawings(next)
  const previous = review?.plan.parts.find((p) => p.id === field('part').value)?.keys[index()]?.frame
  if (record && review) {
    history.push(review)
    if (history.length > 16) history.shift()
  }
  pause()
  review = next
  baked = output
  if (issue) frame = issue.start
  renderer?.destroy()
  renderer = undefined
  clock = undefined
  root.replaceChildren()
  if (output && output.project.asset.kind === 'svg') {
    const asset = output.project.asset
    root.innerHTML = sanitizeSvg(asset.source).source
    const svg = root.querySelector('svg')!
    svg.style.cssText = 'width:100%;height:100%;display:block;overflow:hidden'
    renderer = svgRenderer(svg, asset, { observeVisibility: false })
    clock = compileMotion(output.project.motion)
  }
  const { sheet, parts } = next.plan
  field('scrub').max = String(sheet.frames - 1)
  field('undo').disabled = !history.length
  field('show').disabled = !!issue
  field('export').disabled = field('play').disabled = !output
  options(
    'part',
    parts.map((p) => p.id),
    issue?.part ?? (field('part').value || 'face'),
  )
  const beats = [...new Set(parts.flatMap((p) => p.keys.flatMap((k) => (k.breakdown ? [k.breakdown] : []))))]
  options('beat', beats, field('beat').value)
  beat()
  get('takes').hidden = !beats.includes('pass') || sheet.frames !== 72
  for (const id of ['a', 'b'])
    get(id).classList.toggle(
      'active',
      parts.some((p) => p.keys.some((k) => k.breakdown === 'pass' && k.frame === (id === 'a' ? 23 : 29))),
    )
  get('confirm').hidden = !issue?.token
  get('swap').hidden = issue?.code !== 'drawing-required'
  display(
    'issue',
    next.issues
      .slice(0, 6)
      .map((i) => i.part + ' ' + i.start + '–' + i.end + ' · ' + i.message)
      .join('\n'),
  )
  display(
    'status',
    sheet.frames +
      ' frames · ' +
      sheet.fps +
      ' fps · ' +
      next.issues.length +
      ' issues · ' +
      next.rebuilt.length +
      ' rebuilt',
  )
  spans(issue?.start ?? previous)
}
function edit(change: DrawingEdit) {
  show(reviseDrawing(review, review.revision, change))
}
function save(name: string, data: unknown) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }))
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}
on('open', () => field('file').click())
on(
  'file',
  () => {
    const file = field('file').files?.[0]
    field('file').value = ''
    if (file) void file.text().then((text) => safe(() => show(inspectDrawings(JSON.parse(text)))))
  },
  'change',
)
on('export', () => save('turn.project.json', baked!.project))
on('save', () => save('turn.drawings.json', review.plan))
on('part', () => spans(), 'change')
on(
  'span',
  () => {
    pause()
    frame = current().keys[index()]!.frame
    interval()
  },
  'change',
)
on('beat', beat, 'change')
on('show', overlay, 'change')
on('undo', () => show(history.pop()!, false))
on('reset', () => {
  frame = 0
  show(inspectDrawings(relay))
})
on(
  'scrub',
  () => {
    pause()
    draw(field('scrub').valueAsNumber)
  },
  'input',
)
on('prev', () => {
  pause()
  draw(frame - 1)
})
on('next', () => {
  pause()
  draw(frame + 1)
})
on('play', () => {
  if (playing) {
    pause()
    return
  }
  field('show').checked = false
  overlay()
  const { frames, fps } = review.plan.sheet,
    start = performance.now(),
    from = frame
  playing = true
  display('play', 'Pause')
  function tick(now: number) {
    draw((from + Math.floor((Math.max(0, now - start) * fps) / 1000)) % frames)
    token = requestAnimationFrame(tick)
  }
  token = requestAnimationFrame(tick)
})
on('guide', () =>
  edit({
    op: 'guide',
    part: current().id,
    frame: current().keys[index()]!.frame,
    arc: [field('dx').valueAsNumber, field('dy').valueAsNumber],
    spacing: field('spacing').value as ReturnType<typeof current>['spacing'],
  }),
)
on('insert', () =>
  edit({ op: 'insert', name: 'pose-' + current().id + '-' + frame, frame, part: current().id }),
)
on('move', () => edit({ op: 'retime', name: field('beat').value, frame: field('when').valueAsNumber }))
for (const id of ['a', 'b']) on(id, () => edit({ op: 'retime', name: 'pass', frame: id === 'a' ? 23 : 29 }))
on('confirm', () => edit({ op: 'confirm', token: review.issues[0]!.token! }))
on('swap', () => edit({ op: 'swap', part: review.issues[0]!.part, frame: review.issues[0]!.start }))
frame = 23
show(inspectDrawings(relay))
