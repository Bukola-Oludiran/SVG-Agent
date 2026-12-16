import { fps, frames, runLift, weightPlan } from '../../src/characters/weight'
import { dockScene } from './dock'
const get = <T extends HTMLElement = HTMLElement>(name: string) =>
  document.getElementById(name) as T
const source = get<HTMLTextAreaElement>('source'),
  scrub = get<HTMLInputElement>('scrub')
const original = source.value
const bake = (p: ReturnType<typeof weightPlan.parse>) => [
  runLift(p, 0),
  runLift(p, 1),
  runLift(p, 0, true),
  runLift(p, 1, true),
]
let plan = weightPlan.parse(JSON.parse(original)),
  takes = bake(plan)
let current = 0,
  token = 0
const checked = (name: string) => get<HTMLInputElement>(name).checked
function display() {
  const single = get<HTMLSelectElement>('mode').value
  const close = checked('close')
  const guide = checked('guide')
  get('stage').style.gridTemplateColumns =
    single === 'both' ? 'repeat(2,minmax(0,1fr))' : '1fr'
  ;(checked('reverse') ? takes.slice(2) : takes.slice(0, 2)).forEach(
    ({ poses }, i) => {
      const p = poses[current]!,
        a = p.actors[0]!,
        b = p.actors[1]!
      const panel = get('take' + i)
      panel.hidden = single !== 'both' && single !== String(i)
      if (panel.hidden) return
      // Isolate SVG fragment identifiers in each panel.
      get('image' + i).innerHTML = dockScene(p, guide, close, checked('match'))
        .replaceAll('id="', 'id="take' + i + '-')
        .replaceAll('url(#', 'url(#take' + i + '-')
      get('ownership' + i).textContent = p.owners[0]?.actor ?? 'floor'
      const detail = get('detail' + i)
      detail.hidden = !guide
      detail.textContent = [a, b]
        .map(
          (x) =>
            `${x.id}   ·   ${x.feet.map((ft) => ft.state).join(' / ')}   ·   hand ${x.hand.contact}\nWrist / palm ${(x.hand.wrist / x.hand.span).toFixed(2)}   ·   knuckles ${x.hand.spacing.join(' / ')}   ·   shadow ${Math.round(x.hand.shadow * 100)}%`,
        )
        .join('\n')
    },
  )
  get('time').textContent = String(current).padStart(3, '0') + ' / 143'
  scrub.value = String(current)
  get('legend').hidden = !guide
}
function stop() {
  cancelAnimationFrame(token)
  token = 0
  get('play').textContent = 'Play'
}
function seek(n: number) {
  stop()
  current = Math.max(0, Math.min(frames - 1, n))
  display()
}
get('play').onclick = () => {
  if (token) return stop()
  if (current === frames - 1) current = 0
  const start = performance.now() - (current * 1000) / fps
  function tick(now: number) {
    const frame = Math.max(0, Math.floor((now - start) * fps))
    if (frame >= frames) return seek(frames - 1)
    if (current !== frame) {
      current = frame
      display()
    }
    token = requestAnimationFrame(tick)
  }
  get('play').textContent = 'Pause'
  token = requestAnimationFrame(tick)
}
for (const el of document.querySelectorAll('select,input[type=checkbox]'))
  el.addEventListener('change', display)
for (const btn of document.querySelectorAll<HTMLButtonElement>(
  'button[data-frame]',
))
  btn.onclick = () => seek(Number(btn.dataset.frame))
get('pass').onclick = () => seek(plan.pass)
get('before').onclick = () => seek(current - 1)
get('after').onclick = () => seek(current + 1)
scrub.oninput = () => seek(Number(scrub.value))
function apply() {
  stop()
  try {
    const next = weightPlan.parse(JSON.parse(source.value))
    const results = bake(next)
    for (const { report } of results)
      if (!report.passed) throw Error(JSON.stringify(report.issues[0]))
    plan = next
    takes = results
    get('status').textContent = '576 frames checked. Both casts passed.'
    display()
  } catch (e) {
    get('status').textContent =
      'Previous preview kept. ' + String(e).slice(0, 230)
  }
}
get('apply').onclick = apply
get('restore').onclick = () => {
  source.value = original
  apply()
}
get('save').onclick = () => {
  const anchor = document.createElement('a')
  anchor.href = URL.createObjectURL(
    new Blob([JSON.stringify(plan, null, 2)], { type: 'application/json' }),
  )
  anchor.download = 'shift.json'
  anchor.click()
  setTimeout(() => URL.revokeObjectURL(anchor.href), 1500)
}
get<HTMLInputElement>('open').onchange = async function () {
  const file = get<HTMLInputElement>('open').files?.[0]
  if (file) {
    source.value = await file.text()
    apply()
  }
}
display()
