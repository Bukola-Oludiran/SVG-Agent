import { createFilm, type FilmController } from '../../src/film/player'
import { compose } from './revelation'
import { arms } from './arms'
import { trace } from './overlap-probe'
import type { OverlapPlan } from '../../src/motion/overlap'

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
const { source, plan } = JSON.parse(get('input').textContent!) as {
  source: Parameters<typeof compose>[0]
  plan: OverlapPlan
}
const input = get<HTMLTextAreaElement>('recipe'),
  scrub = get<HTMLInputElement>('scrub'),
  mode = get<HTMLSelectElement>('mode')
let players: FilmController[] = [],
  applied = plan,
  frame = 0,
  request = 0,
  revision = 0
const panels = ['A · Linked', 'B · Offset keys', 'C · Jointed spring'].map(
  (title, i) => {
    const panel = document.createElement('section')
    panel.innerHTML = `<h3>${title}</h3><article><div id="player${i}"></div></article>`
    get('stage').append(panel)
    return panel
  },
)
function stop() {
  cancelAnimationFrame(request)
  request = 0
  get('play').textContent = 'Play'
}
function guides(i: number) {
  const scene = get('player' + i)
  const layer = scene.querySelector('#god')!
  layer.querySelector('.overlay')?.remove()
  if (panels[i]!.hidden || !get<HTMLInputElement>('guides').checked) return
  const items = trace(scene).map(
    ({ base, middle, tip }) =>
      `<path d="M${base} L${middle} L${tip}" stroke="#0d1632" stroke-width="12" fill="none"/><path d="M${base} L${middle} L${tip}" stroke="#9affdc" stroke-width="5" fill="none"/>${[base, middle, tip].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" stroke="#211632" stroke-width="4" fill="#ffcf53"/>`).join('')}`,
  )
  layer.insertAdjacentHTML(
    'beforeend',
    '<g class="overlay">' + items.join('') + '</g>',
  )
}
async function show(n: number) {
  frame = Math.max(0, Math.min(119, n))
  scrub.value = String(frame)
  get('time').textContent = 'Film ' + (87 + frame) + '  /  206'
  const version = revision
  await Promise.all(players.map((p) => p.seek(frame / 24)))
  if (version === revision) players.forEach((_, i) => guides(i))
}
function seek(n: number) {
  stop()
  void show(n)
}
function edit(p: OverlapPlan) {
  input.value = JSON.stringify(p, null, 2)
  get('delays').replaceChildren(
    ...arms.map(({ name }) => {
      const entry = p.parts.find((a) => a.id === name)!
      const label = document.createElement('label')
      label.innerHTML = `<span class="row">${name[3] === 'L' ? 'Left' : 'Right'} ${Number(name[4]) + 1}<output>${entry.delay}</output></span><input type="range" min="0" max="${p.settle - entry.stop - 1}" value="${entry.delay}" id="delay-${name}">`
      label.querySelector('input')!.oninput = () => {
        try {
          const next: OverlapPlan = JSON.parse(input.value)
          const delay = Number(get<HTMLInputElement>('delay-' + name).value)
          next.parts.find((a) => a.id === name)!.delay = delay
          label.querySelector('output')!.textContent = String(delay)
          input.value = JSON.stringify(next, null, 2)
        } catch {
          get('status').textContent = 'Check the timing JSON first.'
        }
      }
      return label
    }),
  )
}
async function apply(raw: string) {
  stop()
  try {
    const { films, plan: p } = compose(source, JSON.parse(raw))
    const version = ++revision
    const hosts = panels.map(() => document.createElement('div'))
    hosts.forEach((h, i) => {
      h.id = 'next' + i
      h.style.visibility = 'hidden'
      panels[i]!.querySelector('article')!.append(h)
    })
    const next = await Promise.all(
      hosts.map((host, i) =>
        createFilm(host, films[i], { observeVisibility: false }),
      ),
    )
    if (version !== revision) {
      next.forEach((p) => p.destroy())
      hosts.forEach((h) => h.remove())
      return
    }
    players.forEach((p) => p.destroy())
    players = next
    hosts.forEach((host, i) => {
      get('player' + i).remove()
      host.id = 'player' + i
      host.style.visibility = ''
    })
    applied = p
    edit(p)
    await show(frame)
    get('status').textContent =
      'Timing applied. Run overlap-build on saved timing to check attachments.'
  } catch (e) {
    get('status').textContent = 'Edit rejected. ' + String(e).slice(0, 240)
  }
}
mode.onchange = () => {
  panels.forEach(
    (p, i) => (p.hidden = mode.value !== 'all' && mode.value !== String(i)),
  )
  get('stage').classList.toggle('single', mode.value !== 'all')
  seek(frame)
}
get('play').onclick = () => {
  if (request) return stop()
  if (frame === 119) frame = 0
  const speed = Number(get<HTMLSelectElement>('speed').value)
  const origin = performance.now() - (frame * 1000) / 24 / speed
  const tick = async (now: number) => {
    const n = Math.floor(((now - origin) * 24 * speed) / 1000)
    if (n >= 119) return seek(119)
    await show(n)
    if (request) request = requestAnimationFrame(tick)
  }
  get('play').textContent = 'Pause'
  request = requestAnimationFrame(tick)
}
get('speed').onchange = stop
get('prev').onclick = () => seek(frame - 1)
get('next').onclick = () => seek(frame + 1)
get('guides').onchange = () => seek(frame)
scrub.oninput = () => seek(Number(scrub.value))
for (const btn of document.querySelectorAll<HTMLButtonElement>(
  'button[data-frame]',
))
  btn.onclick = () => seek(Number(btn.dataset.frame))
get('end').onclick = () => seek(applied.settle)
get('apply').onclick = () => apply(input.value)
get('restore').onclick = () => apply(JSON.stringify(plan))
get('save').onclick = () => {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(applied, null, 2)], { type: 'application/json' }),
  )
  a.download = 'timing.json'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1500)
}
get('file').onchange = async () => {
  const file = get<HTMLInputElement>('file').files?.[0]
  if (file) await apply(await file.text())
}
void apply(JSON.stringify(plan))
