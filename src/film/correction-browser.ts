import type { Target, Box } from './correction'
import { comparePixels } from '../project/pixel-guard'
export { mount, seek, isolate, reset } from './visual-browser'
export { resize } from './review-browser'

export function mark(id: string, xy: [number, number]) {
  const matches = Array.from(document.querySelectorAll<SVGGraphicsElement>('svg [id]')).filter(
    (n) => n.id === id && !n.closest('defs') && getComputedStyle(n).visibility !== 'hidden',
  )
  if (matches.length !== 1) throw Error('Expected one visible shot target ' + id)
  const m = matches[0]!.getScreenCTM()
  if (!m) throw Error('Missing camera transform')
  const pos = new DOMPoint(...xy).matrixTransform(m)
  return [pos.x, pos.y] as [number, number]
}
export function landmarks(t: Target) {
  const d = t.detector
  if (d.kind === 'jump') return [mark(t.source, d.point)]
  if (d.kind === 'slide' || d.kind === 'contact')
    return [mark(t.source, d.point), mark(d.other.id, d.other.point)]
  if (d.kind === 'shrink') return [mark(t.source, d.a), mark(t.source, d.b)]
  return []
}
async function raster(png: string, box?: Box) {
  const img = new Image()
  img.src = 'data:image/png;base64,' + png
  await img.decode()
  const [x, y, w, h] = box ?? [0, 0, img.width, img.height]
  if (x + w > img.width || y + h > img.height) throw Error('Frame size changed')
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!
  ctx.drawImage(img, -x, -y)
  const image = ctx.getImageData(0, 0, w, h)
  return { canvas, ctx, image, pixels: image.data }
}
const inBox = (x: number, y: number, b: Box) => x >= b[0] && x < b[0] + b[2] && y >= b[1] && y < b[1] + b[3]
export async function compare(a: string, b: string, t: Target, lock: boolean) {
  const [left, right] = await Promise.all([raster(a), raster(b)])
  if (left.canvas.width !== right.canvas.width || left.canvas.height !== right.canvas.height)
    throw Error('Frame size changed')
  const { changedPixels, protectedChanges } = comparePixels(left.pixels, right.pixels, (i) => {
    const x = (i / 4) % left.canvas.width,
      y = Math.floor(i / 4 / left.canvas.width)
    return lock || !inBox(x, y, t.crop) || t.guard.some((r) => inBox(x, y, r))
  })
  return { changed: changedPixels, protected: protectedChanges }
}
export async function contribution(a: string, b: string, crop: Box) {
  const [full, hidden] = await Promise.all([raster(a, crop), raster(b, crop)])
  return comparePixels(full.pixels, hidden.pixels, () => false).changedPixels
}
export async function plates(a: string, b: string, neighbor: string, crop: Box) {
  const [full, hidden, other] = (await Promise.all([a, b, neighbor].map((p) => raster(p, crop)))) as [
    Awaited<ReturnType<typeof raster>>,
    Awaited<ReturnType<typeof raster>>,
    Awaited<ReturnType<typeof raster>>,
  ]
  const { ctx, image, canvas } = full,
    data = image.data
  const png = () => canvas.toDataURL().split(',')[1]!
  const color = png()
  const bytes = new Uint8Array(data)
  let raw = ''
  for (let j = 0; j < bytes.length; j += 32768) raw += String.fromCharCode(...bytes.subarray(j, j + 32768))
  const mode = (kind: 'silhouette' | 'grayscale' | 'highlight' | 'motion') => {
    for (let i = 0; i < data.length; i += 4) {
      const l = 0.2126 * bytes[i]! + 0.7152 * bytes[i + 1]! + 0.0722 * bytes[i + 2]!
      const diff = (ref: Uint8ClampedArray) =>
        Math.max(...[0, 1, 2].map((k) => Math.abs(bytes[i + k]! - ref[i + k]!)))
      const value =
        kind === 'silhouette'
          ? diff(hidden.pixels) > 2
            ? 255
            : 0
          : kind === 'motion'
            ? Math.min(255, diff(other.pixels) * 3)
            : kind === 'highlight'
              ? Math.max(0, l - 182) * 3.5
              : l
      data[i] = data[i + 1] = data[i + 2] = value
    }
    ctx.putImageData(image, 0, 0)
    return png()
  }
  return {
    color,
    raw: btoa(raw),
    silhouette: mode('silhouette'),
    grayscale: mode('grayscale'),
    highlight: mode('highlight'),
    motion: mode('motion'),
  }
}
