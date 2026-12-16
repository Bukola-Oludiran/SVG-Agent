import {
  analyzeTrace,
  place,
  visible,
  type Space,
  type TraceTake,
  type Observation,
} from '../../src/film/trace'
import type { Point } from '../../src/motion/spaces'

const el = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.getElementById(id) as T
const input = (id: string) => el<HTMLInputElement>(id)
const text = (id: string, s: string) => (el(id).textContent = s)
const {
  width: w,
  height: h,
  takes,
  pictures,
  fps,
}: {
  width: number
  height: number
  takes: TraceTake[]
  pictures: string[][]
  fps: number
} = JSON.parse(el('data').textContent!)
const plan = takes[0]!.plan
const identity = JSON.stringify(takes.map((t) => [t.sourceHash, t.plan]))
const defaults = () => ({
  start: plan.start,
  end: plan.end,
  index: 0,
  limits: plan.pairs.map((p) => p.tolerance),
  space: 'screen' as Space,
  paths: true,
  ghost: false,
  markers: true,
})
let view = defaults(),
  current = plan.start,
  playing = false,
  rate = 1
const num = (v?: number) =>
  v === undefined
    ? '—'
    : Math.abs(v) < 0.001 && v !== 0
      ? '<0.001'
      : v.toFixed(2)
const xy = (p?: Point) => (p ? p.map((v) => v.toFixed(2)).join(', ') : '—')
function analyze() {
  return takes.map((t) =>
    analyzeTrace(t, view.index, view.start, view.end, view.limits[view.index]),
  )
}
let reports = analyze()
const scenes = takes.map((take, i) => {
  const panel = document.createElement('section')
  panel.className = 'panel'
  panel.innerHTML = `<div class="caption"><span></span><span id="badge${i}" class="chip"></span></div><div class="picture" style="aspect-ratio:${w}/${h}"><img alt="Review frame"><img class="ghost" alt=""><img class="ghost" alt=""><svg viewBox="0 0 ${w} ${h}" aria-hidden="true"></svg></div><div class="metrics" id="metrics${i}"></div>`
  panel.querySelector('span')!.textContent = take.label
  el('deck').append(panel)
  return {
    imgs: panel.querySelectorAll('img'),
    overlay: panel.querySelector('svg')!,
    cells: [] as HTMLButtonElement[],
  }
})
el('deck').classList.toggle('solo', takes.length === 1)
plan.pairs.forEach((p, i) =>
  el<HTMLSelectElement>('pair').add(new Option(p.id, String(i))),
)
const get = (t: TraceTake, f: number) => t.frames[f - plan.start]!
const peak = () =>
  reports.filter((r) => r.longest).sort((a, b) => b.peak! - a.peak!)[0]
    ?.peakFrame
const color = { subject: '#60ffe0', support: '#ffd05b', bad: '#ff816e' }
function overlay(i: number, m: Observation) {
  const take = takes[i]!,
    rows = reports[i]!.samples
  const scale = w / 950
  const f = takes[i]!.frames[current - plan.start]!
  const project = (o: Observation, role: 'subject' | 'support') => {
    if (view.space !== 'relative') return o[role].screen
    if (!m.support.matrix || !o.relative) return undefined
    const q = m.support.point,
      d = role === 'support' ? ([0, 0] as Point) : o.relative
    return place(m.support.matrix, [q[0] + d[0], q[1] + d[1]])
  }
  let body = ''
  const field = (v: Point, r: number, fill: string, stroke = '#111724') =>
    `<circle cx="${v[0]}" cy="${v[1]}" r="${r}" stroke="${stroke}" stroke-width="1.6" fill="${fill}"/>`
  for (const role of ['support', 'subject'] as const) {
    let path = '',
      dots = '',
      link = false
    if (view.paths)
      for (const step of rows) {
        const row = get(take, step.frame),
          o = row.measurements[view.index]!
        if (row.shot !== f.shot || !visible(o)) {
          link = false
          continue
        }
        let p = project(o, role)
        if (view.space === 'document' && p) {
          const c = row.camera,
            v = f.camera
          p = [
            (c.x + (p[0] - w / 2) / c.scale - v.x) * v.scale + w / 2,
            (c.y + (p[1] - h / 2) / c.scale - v.y) * v.scale + h / 2,
          ]
        }
        if (!p) {
          link = false
          continue
        }
        const q: Point = [p[0] / scale, p[1] / scale]
        path += (link && !step.split ? 'L' : 'M') + q.join(' ')
        dots += field(q, step.frame < current ? 3 : 3.6, color[role])
        link = true
      }
    if (path)
      body += `<path d="${path}" stroke="#0c1525" stroke-width="4" fill="none"/><path d="${path}" stroke="${color[role]}" stroke-width="1.8" fill="none"/>${dots}`
  }
  if (view.markers) {
    const a = m.subject.screen,
      b = m.support.screen
    if (a && b && visible(m))
      body += `<path d="M${a[0] / scale} ${a[1] / scale}L${b[0] / scale} ${b[1] / scale}" stroke="#111724" stroke-width="6"/><path d="M${a[0] / scale} ${a[1] / scale}L${b[0] / scale} ${b[1] / scale}" stroke="${rows[current - view.start]!.state === 'miss' ? color.bad : '#fff'}" stroke-width="3"/>`
    if (b && ['visible', 'overlap'].includes(m.support.visibility))
      body += `<rect x="${b[0] / scale - 10}" y="${b[1] / scale - 10}" width="20" height="20" rx="2" stroke="#17202c" stroke-width="6" fill="none"/><rect x="${b[0] / scale - 10}" y="${b[1] / scale - 10}" width="20" height="20" rx="2" stroke="${color.support}" stroke-width="3" fill="none"/>`
    if (a && ['visible', 'overlap'].includes(m.subject.visibility)) {
      const q: Point = [a[0] / scale, a[1] / scale]
      body += field(q, 15, 'none', '#fff') + field(q, 6, color.subject)
    }
  }
  scenes[i]!.overlay.innerHTML =
    `<g transform="scale(${scale})" stroke-linecap="round" stroke-linejoin="round">${body}</g>`
}
function paint(f: number) {
  current = Math.max(view.start, Math.min(view.end - 1, f))
  const row = get(takes[0]!, current)
  const link = el<HTMLAnchorElement>('retake')
  if (link) link.href = '../index.html#press/' + current
  text('shot', row.shot + '　/　' + fps + ' FPS')
  text('frame', 'P ' + row.projectFrame)
  text(
    'time',
    'Film ' +
      current +
      '　·　Shot ' +
      row.shotFrame +
      '　·　Project ' +
      row.projectFrame,
  )
  input('scrub').value = String(current)
  const numbers: string[] = []
  takes.forEach((take, i) => {
    const { imgs, cells } = scenes[i]!
    const r = get(take, current),
      m = r.measurements[view.index]!,
      step = reports[i]!.samples[current - view.start]!
    cells.forEach((btn, k) =>
      btn.toggleAttribute('aria-current', k === current - view.start),
    )
    ;[current, current - 1, current + 1].forEach((v, k) => {
      const img = imgs[k]!
      img.hidden =
        !!k &&
        (!view.ghost ||
          v < view.start ||
          v >= view.end ||
          !!reports[i]!.samples[Math.max(v, current) - view.start]?.split)
      if (!img.hidden && img.dataset.f !== String(v)) {
        img.src = 'data:image/jpeg;base64,' + pictures[i]![v - plan.start]
        img.dataset.f = String(v)
      }
    })
    const state = {
      free: 'Free motion',
      contact: 'Contact',
      miss: 'Miss',
      unverified: 'Unverified',
    }[step.state]
    el('badge' + i).className = 'chip ' + step.state
    text(
      'badge' + i,
      state + (m.gap === undefined ? '' : '　' + num(m.gap) + ' px'),
    )
    const d = step.steps[view.space]
    text(
      'metrics' + i,
      'Step ' +
        num(d?.distance) +
        (view.space === 'screen' ? ' px' : ' units') +
        '　·　Turn ' +
        num(d?.turn) +
        '°　·　' +
        m.subject.visibility +
        ' / ' +
        m.support.visibility,
    )
    const point = (q: typeof m.subject) =>
      q.target +
      '　local (' +
      xy(q.point) +
      ')　doc (' +
      xy(q.document) +
      ')　screen (' +
      xy(q.screen) +
      ')' +
      (q.reason ? '　' + q.reason : '')
    numbers.push(
      take.label +
        ' / ' +
        r.project +
        ' · relative (' +
        xy(m.relative) +
        ')\n' +
        point(m.subject) +
        '\n' +
        point(m.support),
    )
    overlay(i, m)
  })
  text('numbers', numbers.join('\n\n'))
}
function stop() {
  playing = false
  text('play', 'Play')
}
function seek(f: number) {
  stop()
  paint(f)
}
function summary() {
  stop()
  reports = analyze()
  el('findings').replaceChildren()
  reports.forEach((r, i) => {
    const t = takes[i]!,
      box = document.createElement('div'),
      bar = document.createElement('div')
    box.className = 'report'
    bar.className = 'timeline'
    const title = document.createElement('strong')
    title.textContent =
      t.label +
      '　·　' +
      r.checked +
      ' checked　·　' +
      (r.peak === undefined
        ? 'No measured contacts'
        : 'Peak ' + num(r.peak) + ' px')
    box.append(title, bar)
    scenes[i]!.cells = []
    for (const s of r.samples) {
      const button = document.createElement('button')
      button.className = s.state
      button.title =
        'Film ' +
        s.frame +
        ' / project ' +
        get(t, s.frame).projectFrame +
        ' / ' +
        s.state
      button.setAttribute('aria-label', button.title)
      button.onclick = () => seek(s.frame)
      bar.append(button)
      scenes[i]!.cells.push(button)
    }
    const p = document.createElement('p')
    p.textContent = r.longest
      ? 'Longest miss · ' +
        (r.longest.end - r.longest.start) +
        ' frames from film ' +
        r.longest.start
      : r.ok
        ? 'Every required contact in this range is within tolerance.'
        : r.runs.length
          ? 'Some contacts cannot be verified.'
          : 'No required contact in this range.'
    box.append(p)
    const links = document.createElement('div')
    links.className = 'tags'
    for (const run of r.runs) {
      const link = document.createElement('button')
      link.className = run.status
      const a = get(t, run.start).projectFrame,
        b = get(t, run.end - 1).projectFrame
      link.textContent =
        (run.status === 'miss' ? 'Miss' : 'Check') +
        ' P' +
        a +
        (b === a ? '' : '–' + b)
      link.onclick = () => seek(run.start)
      links.append(link)
    }
    box.append(links)
    el('findings').append(box)
  })
  el<HTMLButtonElement>('peak').disabled = peak() === undefined
  input('scrub').min = String(view.start)
  input('scrub').max = String(view.end - 1)
  input('start').value = String(view.start)
  input('end').value = String(view.end - 1)
  input('tol').value = String(view.limits[view.index])
  el<HTMLSelectElement>('pair').value = String(view.index)
  el<HTMLSelectElement>('space').value = view.space
  for (const k of ['paths', 'ghost', 'markers'] as const) {
    el(k).classList.toggle('active', view[k])
    el(k).setAttribute('aria-pressed', String(view[k]))
  }
  text('status', '')
  paint(current)
}
el('apply').onclick = () => {
  const start = input('start').valueAsNumber,
    end = input('end').valueAsNumber + 1,
    limit = input('tol').valueAsNumber
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(end) ||
    start < plan.start ||
    end > plan.end ||
    end <= start ||
    !Number.isFinite(limit) ||
    limit < 0 ||
    limit > 8192
  ) {
    text(
      'status',
      'Use film frames ' +
        plan.start +
        '–' +
        (plan.end - 1) +
        ' and a tolerance from 0 to 8192.',
    )
    return
  }
  view.start = start
  view.end = end
  view.limits[view.index] = limit
  summary()
}
for (const k of ['paths', 'ghost', 'markers'] as const)
  el(k).onclick = () => {
    view[k] = !view[k]
    summary()
  }
el('pair').onchange = () => {
  view.index = Number(input('pair').value)
  summary()
}
el('space').onchange = () => {
  view.space = input('space').value as Space
  summary()
}
el('undo').onclick = () => {
  view = defaults()
  summary()
  seek(peak() ?? view.start)
}
el('peak').onclick = () => seek(peak() ?? view.start)
el('prev').onclick = () => seek(current - 1)
el('next').onclick = () => seek(current + 1)
input('scrub').oninput = () => seek(input('scrub').valueAsNumber)
el('rate').onclick = () => {
  stop()
  rate = rate === 1 ? 0.25 : 1
  text('rate', rate === 1 ? '1×' : '¼×')
}
let epoch = 0
el('play').onclick = () => {
  if (playing) {
    stop()
    return
  }
  const start = current >= view.end - 1 ? view.start : current,
    begin = performance.now(),
    id = ++epoch
  playing = true
  text('play', 'Pause')
  function tick(now: number) {
    if (!playing || id !== epoch) return
    const f = start + Math.floor(((now - begin) * fps * rate) / 1000)
    if (f !== current) paint(f)
    if (f >= view.end - 1) stop()
    else requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
document.onkeydown = (e) => {
  if (
    ['SELECT', 'INPUT', 'BUTTON', 'SUMMARY'].includes(
      (e.target as Element).tagName,
    )
  )
    return
  const id = (
    { ' ': 'play', ArrowLeft: 'prev', ArrowRight: 'next' } as Record<
      string,
      string
    >
  )[e.key]
  if (id) {
    e.preventDefault()
    el(id).click()
  }
}
function download(file: string, findings = false) {
  const a = document.createElement('a')
  const data = {
    version: 1,
    identity,
    current,
    view,
    ...(findings ? { reports } : {}),
  }
  a.href = URL.createObjectURL(
    new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
  )
  a.download = file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 500)
}
el('save').onclick = () => download('trace-settings.json')
el('download').onclick = () => download('trace-findings.json', true)
el('open').onclick = () => input('import').click()
input('import').onchange = async () => {
  const file = input('import').files?.[0]
  if (!file) return
  try {
    const s = JSON.parse(await file.text()),
      v = s.view
    if (
      !v ||
      !Number.isInteger(v.start) ||
      !Number.isInteger(v.end) ||
      s.identity !== identity ||
      s.version !== 1 ||
      !Number.isInteger(s.current) ||
      !Number.isInteger(v.index) ||
      !plan.pairs[v.index] ||
      !Array.isArray(v.limits) ||
      v.limits.length !== plan.pairs.length ||
      !v.limits.every(
        (n: number) => Number.isFinite(n) && n >= 0 && n <= 8192,
      ) ||
      !['screen', 'document', 'relative'].includes(v.space) ||
      ![v.ghost, v.paths, v.markers].every((x) => typeof x === 'boolean')
    )
      throw Error('Invalid settings')
    analyzeTrace(takes[0]!, v.index, v.start, v.end, v.limits[v.index])
    view = v
    current = s.current
    summary()
    text('status', 'Settings restored')
  } catch {
    text('status', 'Use valid settings from this trace.')
  }
  input('import').value = ''
}
summary()
seek(peak() ?? view.start)
