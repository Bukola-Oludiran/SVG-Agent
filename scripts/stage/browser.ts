import { mount, seek, reset, isolate } from '../../src/film/visual-browser'
export { mount, seek, reset, isolate }
import type { Mark } from '../../src/film/staging'

function find(id: string) {
  const list = Array.from(
    document.querySelectorAll<SVGGraphicsElement>('svg [id]'),
  ).filter(
    (node) => node.id === id && getComputedStyle(node).visibility === 'visible',
  )
  if (list.length !== 1) throw Error('Missing or ambiguous part ' + id)
  return list[0]!
}
export function box(m: Mark) {
  const e = find(m.target),
    matrix = e.getScreenCTM()!
  const b = e.getBBox(),
    [u, v, w, h] = m.rect ?? [b.x, b.y, b.width, b.height]
  const pts = [
    [u, v],
    [u + w, v],
    [u, v + h],
    [u + w, v + h],
  ].map((p) => new DOMPoint(...p).matrixTransform(matrix))
  const xs = pts.map((p) => p.x),
    ys = pts.map((p) => p.y),
    x = Math.max(0, Math.floor(Math.min(...xs)) - 3),
    y = Math.max(0, Math.floor(Math.min(...ys)) - 3)
  const width = Math.min(innerWidth, Math.ceil(Math.max(...xs)) + 3) - x,
    height = Math.min(innerHeight, Math.ceil(Math.max(...ys)) + 3) - y
  const center = new DOMPoint(u + w / 2, v + h / 2).matrixTransform(matrix)
  return {
    center: [center.x, center.y] as [number, number],
    scale: Math.hypot(matrix.c, matrix.d),
    clip: width > 0 && height > 0 ? { x, y, width, height } : null,
  }
}
async function raster(src: string) {
  const img = new Image()
  img.src = 'data:image/png;base64,' + src
  await img.decode()
  const c = document.createElement('canvas')
  c.width = img.width
  c.height = img.height
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, 0, 0)
  return { c, ctx }
}
export async function views(src: string) {
  const { c } = await raster(src)
  const small = document.createElement('canvas')
  small.width = 320
  small.height = Math.round((c.height * 320) / c.width)
  const ctx = small.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(c, 0, 0, small.width, small.height)
  return {
    full: c.toDataURL('image/webp', 0.91),
    small: small.toDataURL('image/webp', 0.92),
  }
}
export async function pixels({
  src,
  minus,
  only,
  clip,
}: {
  src: string
  minus: string
  only?: string
  clip: { x: number; y: number; width: number; height: number }
}) {
  const { x, y, width: w, height: h } = clip
  const [a, b, mask] = await Promise.all([
    raster(src),
    raster(minus),
    only ? raster(only) : undefined,
  ])
  const data = a.ctx.getImageData(x, y, w, h),
    before = b.ctx.getImageData(0, 0, w, h).data,
    alpha = mask?.ctx.getImageData(0, 0, w, h).data
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const ctx = c.getContext('2d')!
  ctx.putImageData(data, 0, 0)
  const crop = c.toDataURL('image/webp', 0.96)
  let support = 0,
    changed = 0
  const rgba = data.data
  for (let i = 0; i < rgba.length; i += 4) {
    const painted = !alpha || alpha[i + 3]! >= 16
    const visible =
      painted &&
      [0, 1, 2].some((k) => Math.abs(rgba[i + k]! - before[i + k]!) >= 6)
    if (painted) support++
    if (visible) changed++
    const v = visible ? 250 : painted && alpha ? 72 : 12
    rgba[i] = rgba[i + 1] = rgba[i + 2] = v
    rgba[i + 3] = 255
  }
  ctx.putImageData(data, 0, 0)
  return { support, changed, crop, mask: c.toDataURL() }
}
