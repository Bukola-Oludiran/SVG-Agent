import { parseFilm, totalFrames } from '../../src/film/core'
import { createFilm, type FilmController } from '../../src/film/player'
import { relightFilm, type LightingPlan } from '../../src/film/lighting'
const el = (id: string) => document.getElementById(id)!
const input = (id: string) => el(id) as HTMLInputElement
const detail = el('detail') as HTMLSelectElement
const data = JSON.parse(el('data').textContent!)
const source = parseFilm(data.source)
const seek = input('seek'),
  wipe = input('wipe')
const last = totalFrames(source) - 1
el('title').textContent = source.title
el('monitor').style.aspectRatio = source.width + '/' + source.height
seek.max = String(last)
let original: FilmController, relit: FilmController
let active: ReturnType<typeof relightFilm> | undefined
const history: LightingPlan[] = []
let raf = 0,
  epoch = 0,
  busy = false
function compare() {
  el('monitor').style.setProperty('--split', wipe.value + '%')
  el('divider').hidden = ['0', '100'].includes(wipe.value)
  for (const btn of document.querySelectorAll<HTMLButtonElement>(
    '#views button',
  ))
    btn.setAttribute('aria-pressed', String(btn.dataset.value === wipe.value))
}
for (const btn of document.querySelectorAll<HTMLButtonElement>('#views button'))
  btn.onclick = () => {
    wipe.value = btn.dataset.value!
    compare()
  }
wipe.oninput = compare
compare()
function stop() {
  epoch++
  cancelAnimationFrame(raf)
  el('play').textContent = 'Play'
  raf = 0
}
function warn(error: unknown) {
  stop()
  el('status').className = 'warn'
  el('status').textContent = String(error)
}
function block(value: boolean) {
  busy = value
  for (const control of document.querySelectorAll<
    HTMLInputElement | HTMLButtonElement | HTMLSelectElement
  >('button,input,select'))
    control.disabled = value
  ;(el('undo') as HTMLButtonElement).disabled = value || history.length === 0
}
async function present(f: number) {
  seek.value = String(f)
  const t = f / source.fps
  el('clock').textContent = f + ' / ' + last + '  ·  ' + t.toFixed(2) + ' s'
  await Promise.all([original.seek(t), relit.seek(t)])
}
seek.oninput = () => {
  stop()
  void present(seek.valueAsNumber).catch(warn)
}
el('start').onclick = () => {
  stop()
  void present(0).catch(warn)
}
el('play').onclick = () => {
  if (raf) {
    stop()
    return
  }
  const start = performance.now(),
    id = ++epoch,
    f = seek.valueAsNumber === last ? 0 : seek.valueAsNumber
  el('play').textContent = 'Pause'
  const tick = async () => {
    if (id !== epoch) return
    const next = Math.min(
      last,
      f + Math.floor(((performance.now() - start) * source.fps) / 1000),
    )
    await present(next)
    if (id !== epoch) return
    if (next === last) stop()
    else raf = requestAnimationFrame(() => void tick().catch(warn))
  }
  raf = requestAnimationFrame(() => void tick().catch(warn))
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) stop()
})
const fields = [
  ['amount', 'Time of day', 100],
  ['angle', 'Light angle', 360],
  ['intensity', 'Intensity', 100],
  ['rim', 'Rim light', 100],
  ['emission', 'Glow', 100],
  ['density', 'Depth haze', 100],
] as const
for (const [key, label, max] of fields) {
  const row = document.createElement('label')
  row.innerHTML =
    '<span class="pair">' +
    label +
    '<output id="' +
    key +
    '-out"></output></span><input id="' +
    key +
    '" min="0" max="' +
    max +
    '" type="range">'
  el('settings').append(row)
  input(key).oninput = () => {
    el(key + '-out').textContent =
      input(key).value + (key === 'angle' ? '°' : '%')
  }
}
function sync(plan: LightingPlan) {
  for (const [key] of fields) {
    const v =
      key === 'angle'
        ? ((plan.light.angleDeg % 360) + 360) % 360
        : 100 *
          (key === 'intensity'
            ? plan.light.intensity
            : key === 'density'
              ? plan.ambient.density
              : plan[key])
    input(key).value = String(v)
    input(key).dispatchEvent(new Event('input'))
  }
  detail.value = plan.detail
  const a = plan.ambient
  el('palette').replaceChildren(
    ...[a.shadow, a.mid, a.haze, a.highlight, plan.light.color].map((color) => {
      const chip = document.createElement('span')
      chip.style.backgroundColor = color
      chip.title = color
      return chip
    }),
  )
}
async function apply(raw: unknown, undo = false) {
  if (busy) return
  stop()
  block(true)
  const status = el('status')
  status.textContent = 'Checking artwork and motion…'
  const host = document.createElement('div')
  host.style.cssText = 'position:absolute;inset:0;opacity:0'
  let candidate: FilmController | undefined
  try {
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    const result = relightFilm(source, raw)
    el('relit').append(host)
    candidate = await createFilm(host, result.film)
    await candidate.seek(seek.valueAsNumber / source.fps)
    if (candidate.diagnostics.length)
      throw Error(candidate.diagnostics[0]!.message)
    relit?.destroy()
    el('relit').replaceChildren(host)
    host.style.opacity = ''
    relit = candidate
    if (undo) history.pop()
    else if (active) history.push(active.plan)
    active = result
    sync(result.plan)
    const r = result.report
    status.className = r.unsupported.length ? 'warn' : ''
    status.textContent =
      r.changed.toLocaleString('en-US') +
      ' paint changes · ' +
      r.protectedPaint +
      ' protected paints · Geometry, bindings and motion match.' +
      (r.unsupported.length
        ? ' Unchanged paints include ' + r.unsupported.join(', ')
        : '')
  } catch (e) {
    candidate?.destroy()
    host.remove()
    warn(e)
  } finally {
    block(false)
  }
}
el('apply').onclick = () => {
  if (!active) return
  const p = structuredClone(active.plan)
  for (const [key] of fields) {
    const value = input(key).valueAsNumber
    if (key === 'angle') p.light.angleDeg = value
    else if (key === 'density') p.ambient.density = value / 100
    else if (key === 'intensity') p.light.intensity = value / 100
    else p[key] = value / 100
  }
  p.detail = detail.value as LightingPlan['detail']
  void apply(p)
}
el('undo').onclick = () => {
  if (history.length) void apply(history.at(-1), true)
}
input('open').onchange = async () => {
  const f = input('open').files?.[0]
  input('open').value = ''
  if (!f) return
  try {
    await apply(JSON.parse(await f.text()))
  } catch (e) {
    warn(e)
  }
}
for (const [id, key] of [
  ['recipe', 'plan'],
  ['save', 'film'],
  ['report', 'report'],
] as const) {
  el(id).onclick = () => {
    if (!active) return
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(active[key])], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = source.id + '.' + key + '.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
}
async function init() {
  block(true)
  original = await createFilm(el('original'), source)
  busy = false
  await apply(data.plan)
  if (active) await present(0)
}
init().catch(warn)
