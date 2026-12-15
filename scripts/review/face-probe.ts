import type { FacePatch } from '../../src/characters/face-coverage'
import type { Matrix } from '../../src/film/trace'

function part(id: string) {
  const node = window.traceSession.target(id)
  if (!node) throw Error('Missing or ambiguous face part ' + id)
  return node
}
function shown(id: string) {
  for (
    let n: Element | null = part(id);
    n instanceof SVGElement;
    n = n.parentElement
  ) {
    const s = getComputedStyle(n)
    if (s.maskImage !== 'none' || s.clipPath !== 'none' || s.filter !== 'none')
      throw Error('Unsupported face mask, filter or clip')
    if (
      s.display === 'none' ||
      s.visibility !== 'visible' ||
      Number(s.opacity) === 0
    )
      return false
  }
  return true
}
export function pose(list: FacePatch[]) {
  return list.map((p) => {
    const open = shown(p.open),
      closed = shown(p.closed)
    const half = p.half && shown(p.half)
    const join = p.join && shown(p.id + '-join')
    const m = part(p.feature).getScreenCTM()
    if (!m || !Number.isFinite(m.inverse().a))
      throw Error('Unresolved face transform')
    const matrix: Matrix = [m.a, m.b, m.c, m.d, m.e, m.f]
    return {
      matrix,
      state: closed ? 'closed' : half ? 'half' : 'open',
      valid:
        shown(p.feature) &&
        shown(p.id + '-backing') &&
        open !== closed &&
        (!p.join || join === open),
      d: part(p.id + '-backing').getAttribute('d')!,
    }
  })
}
let restore: (() => void)[] = []
export function hide(list: FacePatch[]) {
  for (const p of list)
    for (const id of [p.open, p.closed]) {
      const el = part(id)
      const prior = el.getAttribute('style')
      restore.push(() => {
        if (prior === null) el.removeAttribute('style')
        else el.setAttribute('style', prior)
      })
      el.style.setProperty('opacity', '0', 'important')
    }
}
export function reset() {
  for (const fn of restore.reverse()) fn()
  restore = []
}

async function image(png: string) {
  const bytes = atob(png),
    raw = new Uint8Array(bytes.length)
  for (let i = 0; i < bytes.length; i++) raw[i] = bytes.charCodeAt(i)
  const bitmap = await createImageBitmap(new Blob([raw], { type: 'image/png' }))
  const canvas = document.createElement('canvas')
  canvas.width = bitmap.width
  canvas.height = bitmap.height
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(bitmap, 0, 0)
  bitmap.close()
  return {
    canvas,
    ctx,
    pixels: ctx.getImageData(0, 0, canvas.width, canvas.height).data,
  }
}
type Rect = [number, number, number, number]
function contains([l, t, r, b]: Rect, x: number, y: number) {
  return x >= l && x <= r && y >= t && y <= b
}
function extents(box: Rect, m: DOMMatrix): Rect {
  const [l, t, r, b] = box
  const corners = [
    [l, t],
    [r, t],
    [r, b],
    [l, b],
  ].map(([x, y]) => new DOMPoint(x, y).matrixTransform(m))
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y)
  return [
    Math.floor(Math.min(...xs)),
    Math.floor(Math.min(...ys)),
    Math.ceil(Math.max(...xs)),
    Math.ceil(Math.max(...ys)),
  ]
}
export async function compare({
  list,
  states,
  images,
}: {
  list: FacePatch[]
  states: ReturnType<typeof pose>
  images: string[]
}) {
  const [a, b, h] = (await Promise.all(images.map(image))) as [
    Awaited<ReturnType<typeof image>>,
    Awaited<ReturnType<typeof image>>,
    Awaited<ReturnType<typeof image>>,
  ]
  const { width, height } = b.canvas
  const before = new Uint32Array(a.pixels.buffer),
    after = new Uint32Array(b.pixels.buffer),
    hidden = new Uint32Array(h.pixels.buffer)
  const regions = list.map((p, i) => {
    const m = new DOMMatrix(states[i]!.matrix)
    return { p, m, inv: m.inverse(), limits: extents(p.bounds, m) }
  })
  let outside = 0,
    changed = 0,
    maxDiff = 0
  const limits = [width, height, 0, 0]
  for (let i = 0; i < after.length; i++) {
    if (before[i] === after[i]) continue
    changed++
    const x = (i % width) + 0.5,
      y = Math.floor(i / width) + 0.5
    if (
      !regions.some(({ p, inv }) =>
        contains(
          p.bounds,
          x * inv.a + y * inv.c + inv.e,
          x * inv.b + y * inv.d + inv.f,
        ),
      )
    ) {
      outside++
      maxDiff = Math.max(
        maxDiff,
        ...[0, 1, 2].map((n) =>
          Math.abs(a.pixels[i * 4 + n]! - b.pixels[i * 4 + n]!),
        ),
      )
      limits[0] = Math.min(limits[0]!, x)
      limits[1] = Math.min(limits[1]!, y)
      limits[2] = Math.max(limits[2]!, x)
      limits[3] = Math.max(limits[3]!, y)
    }
  }
  const faces = regions.map(({ p, m, inv, limits }, k) => {
    const state = states[k]!
    const mask = new Path2D(state.d)
    b.ctx.lineWidth = 3
    let interior = 0,
      required = 0,
      missing = 0,
      leak = 0,
      edits = 0
    const protectedAreas = p.protect.map((r) => ({
      name: r.name,
      samples: 0,
      changed: 0,
    }))
    const [l, t, r, d] = extents(
      [
        Math.min(p.bounds[0], ...p.protect.map((q) => q.box[0])),
        Math.min(p.bounds[1], ...p.protect.map((q) => q.box[1])),
        Math.max(p.bounds[2], ...p.protect.map((q) => q.box[2])),
        Math.max(p.bounds[3], ...p.protect.map((q) => q.box[3])),
      ],
      m,
    )
    const visible = l >= 0 && t >= 0 && r <= width && d <= height
    for (let y = Math.max(0, t); y < Math.min(height, d); y++)
      for (let x = Math.max(0, l); x < Math.min(width, r); x++) {
        const i = y * width + x,
          u = inv.a * (x + 0.5) + inv.c * (y + 0.5) + inv.e,
          v = inv.b * (x + 0.5) + inv.d * (y + 0.5) + inv.f
        if (contains(p.bounds, u, v) && before[i] !== after[i]) edits++
        for (const [j, region] of p.protect.entries())
          if (contains(region.box, u, v)) {
            protectedAreas[j]!.samples++
            if (before[i] !== after[i]) protectedAreas[j]!.changed++
          }
        // Check a fixed skin region independently of the editable path so a
        // smaller backing cannot pass by excluding the leak from the sample.
        const core = contains(p.skin, u, v)
        const fill = b.ctx.isPointInPath(mask, u, v)
        if (core) {
          required++
          if (!fill) missing++
        }
        if (!core && (!fill || b.ctx.isPointInStroke(mask, u, v))) continue
        interior++
        if (after[i] !== hidden[i]) leak++
      }
    const w = Math.min(
        width,
        Math.max(64, Math.round(p.crop * Math.hypot(m.a, m.b))),
      ),
      hh = Math.min(height, Math.round(w * 0.72))
    const x = Math.min(
      width - w,
      Math.max(0, Math.round((limits[0] + limits[2] - w) / 2)),
    )
    const y = Math.min(
      height - hh,
      Math.max(0, Math.round((limits[1] + limits[3] - hh) / 2)),
    )
    const preview = document.createElement('canvas')
    preview.width = w
    preview.height = hh
    const crops = [a, b, h].map(({ canvas }) => {
      preview.getContext('2d')!.drawImage(canvas, x, y, w, hh, 0, 0, w, hh)
      return preview.toDataURL('image/webp', 0.96)
    })
    return {
      id: p.id,
      matrix: state.matrix,
      crop: { x, y, w, h: hh },
      state: state.state,
      visible,
      valid: state.valid,
      interior,
      required,
      missing,
      leak,
      edits,
      protectedAreas,
      crops,
      ok:
        visible &&
        state.valid &&
        interior > 0 &&
        required > 0 &&
        !missing &&
        !leak &&
        protectedAreas.every((area) => area.samples > 0 && !area.changed),
    }
  })
  return {
    outside,
    changed,
    maxDiff,
    limits: outside ? limits : undefined,
    faces,
    ok: outside === 0 && faces.every((f) => f.ok),
  }
}
