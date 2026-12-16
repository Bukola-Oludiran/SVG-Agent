import type { Inspection } from '../../src/characters/motion-inspection'
import type { JointReview } from './joint-check.mts'
import type { MotionReport } from './motion-cli.mts'
export type InspectionData = {
  digest: string
  recipe: Inspection
  report: MotionReport
}
type Point = [number, number]
const el = (id: string) => document.getElementById(id)!
const select = (id: string) => el(id) as HTMLSelectElement
export function inspectionControls(
  data: InspectionData,
  proof: JointReview,
  current: () => { shot: string; index: number },
  loadShot: (k: number) => void,
  go: (i: number) => void,
  stop: () => void,
) {
  const { report, recipe } = data
  const zoom = select('zoom'),
    mode = select('mode'),
    speed = select('speed')
  const dots = el('dots') as HTMLInputElement
  const upload = el('upload') as HTMLInputElement
  const undo = el('undo') as HTMLButtonElement
  const main = document.querySelector('main')!
  document.querySelector('h1')!.textContent = document.title =
    'Motion inspector'
  document.querySelector('header small')!.textContent =
    'SVG-Agent    /    Motion study 87.4'
  el('tools').hidden = el('details').hidden = false
  const row = () =>
    report.shots.find((s) => s.id === current().shot)!.frames[current().index]!
  const notice = (s: string) => {
    el('notice').textContent = s
  }
  const state = () => ({
    version: 1,
    digest: data.digest,
    shot: current().shot,
    frame: row().frame,
    images: row().images,
    mode: mode.value,
    zoom: zoom.value,
    speed: speed.value,
    dots: dots.checked,
  })
  type State = ReturnType<typeof state>
  const history: State[] = []
  function remember() {
    history.push(state())
    if (history.length > 80) history.shift()
    undo.disabled = false
  }
  const button = (host: string, label: string, fn: () => void) => {
    const b = document.createElement('button')
    b.textContent = label
    b.onclick = fn
    el(host).append(b)
    return b
  }
  function renderMode() {
    main.dataset.mode = mode.value
  }
  function restore(v: State, add: boolean) {
    const k = report.shots.findIndex((s) => s.id === v.shot)
    const s = report.shots[k],
      i = s?.frames.findIndex((f) => f.frame === v.frame) ?? -1
    const f = s?.frames[i]
    const allowed = [
      '-1',
      ...(s?.summary.stripCounts.map((_, i) => String(i)) ?? []),
      ...(f?.face?.faces.map((p) => 'face:' + p.id) ?? []),
      ...(f?.hand ? ['handoff'] : []),
    ]
    if (
      v.version !== 1 ||
      v.digest !== data.digest ||
      !f ||
      JSON.stringify(v.images) !== JSON.stringify(f.images) ||
      !allowed.includes(v.zoom) ||
      !['before', 'after', 'both'].includes(v.mode) ||
      !['1', '.5', '.25'].includes(v.speed) ||
      typeof v.dots !== 'boolean'
    )
      throw Error('Wrong study or frame')
    if (add) remember()
    loadShot(k)
    mode.value = v.mode
    zoom.value = v.zoom
    speed.value = v.speed
    dots.checked = v.dots
    renderMode()
    go(i)
    notice('Verified frame ' + v.frame)
  }
  // Record the state before a control changes, including keyboard edits.
  let previous: State | undefined
  const rememberPrevious = () => {
    if (!previous) return
    const now = state()
    if (
      previous.mode === now.mode &&
      previous.dots === now.dots &&
      previous.speed === now.speed &&
      previous.zoom === now.zoom
    )
      return
    history.push({
      ...now,
      mode: previous.mode,
      dots: previous.dots,
      speed: previous.speed,
      zoom: previous.zoom,
    })
    if (history.length > 80) history.shift()
    undo.disabled = false
    previous = now
  }
  for (const control of [mode, zoom, speed, dots])
    control.addEventListener('change', rememberPrevious, true)
  el('stats').addEventListener(
    'click',
    (e) => {
      if ((e.target as Element).closest('button')) remember()
    },
    true,
  )
  el('tabs').addEventListener(
    'click',
    (e) => {
      if ((e.target as Element).closest('button')) remember()
    },
    true,
  )
  mode.onchange = () => {
    renderMode()
    go(current().index)
  }
  undo.onclick = () => {
    const v = history.pop()
    if (v) restore(v, false)
    undo.disabled = !history.length
  }
  el('save').onclick = () => {
    stop()
    const a = document.createElement('a')
    a.href = URL.createObjectURL(
      new Blob([JSON.stringify(state(), null, 2)], {
        type: 'application/json',
      }),
    )
    a.download = 'inspection-frame-' + row().frame + '.json'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 4000)
    notice('Saved frame ' + row().frame)
  }
  el('open').onclick = () => {
    stop()
    upload.click()
  }
  upload.onchange = async () => {
    try {
      const file = upload.files?.[0]
      if (!file) return
      if (file.size > 32000) throw Error('Large file')
      restore(JSON.parse(await file.text()), true)
    } catch {
      notice('View rejected. Check the study and frame.')
    } finally {
      upload.value = ''
    }
  }
  function detail() {
    const f = row()
    const face = f.face?.faces.find((p) => 'face:' + p.id === zoom.value)
    if (face) {
      const { x, y, w, h } = face.crop
      return {
        focus: [x + w / 2, y + h / 2] as Point,
        factor: Math.max(1, proof.width / (1.4 * w)),
      }
    }
    if (f.hand && zoom.value === 'handoff') {
      const a = f.hand.grips[0]!.point,
        b = f.hand.grips[1]!.point
      if (a && b)
        return {
          focus: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] as Point,
          factor: 2.2,
        }
    }
  }
  function overlay(
    c: CanvasRenderingContext2D,
    left: number,
    top: number,
    w: number,
    h: number,
  ) {
    const f = row()
    const map = ([x, y]: Point): Point => [
      ((x - left) * 960) / w,
      ((y - top) * 540) / h,
    ]
    c.save()
    c.lineWidth = 2
    for (const p of f.face?.faces ?? []) {
      if (zoom.value !== '-1' && zoom.value !== 'face:' + p.id) continue
      const patch = recipe.faces.patches.find((a) => a.id === p.id)!
      const [a, b, d, e, x, y] = p.matrix
      const [l, t, r, u] = patch.skin
      c.strokeStyle = '#ffe585'
      c.beginPath()
      for (const [v, z] of [
        [l, t],
        [r, t],
        [r, u],
        [l, u],
      ] as Point[])
        c.lineTo(...map([a * v + d * z + x, b * v + e * z + y]))
      c.closePath()
      c.stroke()
    }
    if (zoom.value === '-1' || zoom.value === 'handoff') {
      for (const g of f.hand?.grips ?? []) {
        if (!g.point || g.state === 'free') continue
        c.strokeStyle = g.state === 'contact' ? '#7bffde' : '#ff674b'
        c.beginPath()
        c.arc(...map(g.point), 9, 0, Math.PI * 2)
        c.stroke()
        if (g.grip) {
          c.beginPath()
          c.arc(...map(g.grip), 3, 0, Math.PI * 2)
          c.stroke()
        }
      }
    }
    c.restore()
  }
  const tiles = new Map<string, HTMLButtonElement>()
  function load(k: number) {
    const s = report.shots[k]!
    const first = s.frames[0]!
    const shared = s.frames.filter((f) => f.hand?.owner === 'Both').length
    if (shared)
      el('result').textContent =
        (s.summary.ok ? 'Checks passed' : 'Check frame ' + s.summary.first) +
        ' · ' +
        s.frames.length +
        ' frames · ' +
        shared +
        ' shared grip frames'
    el('details').replaceChildren()
    tiles.clear()
    function tile(value: string, title: string) {
      zoom.add(new Option(title, value))
      const b = button('details', '', () => {
        remember()
        zoom.value = zoom.value === value ? '-1' : value
        go(current().index)
      })
      const name = document.createElement('small')
      name.textContent = title
      b.append(name, document.createElement('span'))
      tiles.set(value, b)
    }
    for (const face of first.face?.faces ?? [])
      tile('face:' + face.id, 'Face · ' + face.id)
    const blink = s.frames.findIndex((f) =>
      f.face?.faces.some((p) => p.state === 'closed'),
    )
    if (blink >= 0) button('lows', 'Blink', () => go(blink))
    if (first.hand) {
      tile('handoff', 'Handoff')
      button('lows', 'Catch', () => go(recipe.handoff!.catch))
      button('lows', 'Release', () => go(recipe.handoff!.release))
    }
    if (!s.summary.ok)
      button('lows', 'First failure', () =>
        go(s.frames.findIndex((f) => f.failures.length > 0)),
      )
  }
  function update() {
    previous = state()
    const f = row()
    for (const [key, b] of tiles) {
      const face = f.face?.faces.find((a) => 'face:' + a.id === key)
      b.setAttribute('aria-pressed', String(key === zoom.value))
      b.querySelector('span')!.textContent = face
        ? face.state +
          ' · ' +
          face.edits +
          ' pixels changed · ' +
          face.leak +
          ' leaks · ' +
          face.missing +
          ' missed'
        : f.hand!.owner +
          ' · ' +
          (f.hand!.ok ? 'contact verified' : 'check contact')
    }
    if (!f.failures.length)
      el('status').textContent = [
        f.face ? 'Gold marks the protected skin.' : '',
        f.hand ? 'Rings show the active grips.' : '',
        'Select any detail to zoom.',
      ]
        .filter(Boolean)
        .join(' ')
  }
  return { overlay, detail, load, update }
}
