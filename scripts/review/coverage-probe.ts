import type { Point } from '../../src/motion/spaces'
import type { Hit } from '../../src/film/coverage'

type Shape = SVGGraphicsElement
function visible(el: Element) {
  for (
    let p: Element | null = el;
    p instanceof SVGElement;
    p = p.parentElement
  ) {
    const s = getComputedStyle(p)
    if (
      s.display === 'none' ||
      s.visibility !== 'visible' ||
      Number(s.opacity) === 0
    )
      return false
  }
  return true
}
function shapes(group: Shape) {
  const nodes = [group, ...Array.from(group.querySelectorAll('*'))]
  const result: { el: SVGGeometryElement; inverse: DOMMatrix }[] = []
  for (const el of nodes) {
    if (!visible(el)) continue
    for (
      let p: Element | null = el;
      p instanceof SVGElement;
      p = p.parentElement
    ) {
      const s = getComputedStyle(p)
      if (
        s.maskImage !== 'none' ||
        s.clipPath !== 'none' ||
        s.filter !== 'none' ||
        s.pointerEvents === 'none' ||
        p.hasAttribute('data-motion-strip') ||
        s.mixBlendMode !== 'normal'
      )
        throw Error('Mask, clip, filter, blend or unsupported hit testing')
    }
    if (el instanceof SVGGElement) continue
    if (!(el instanceof SVGGeometryElement))
      throw Error('Unsupported drawing type')
    const m = el.getScreenCTM()
    if (!m || !Number.isFinite(m.inverse().a))
      throw Error('Missing or singular transform')
    const style = getComputedStyle(el)
    if (style.fill.startsWith('url(')) throw Error('Unsupported paint server')
    if (
      style.fill !== 'none' &&
      Number(style.fillOpacity) > 0 &&
      !(style.fill.startsWith('rgba(') && style.fill.endsWith(', 0)'))
    )
      result.push({ el, inverse: m.inverse() })
  }
  if (!result.length) throw Error('Hidden part or missing fill')
  return (p: DOMPoint) =>
    result.some(({ el, inverse }) =>
      el.isPointInFill(p.matrixTransform(inverse)),
    )
}

let restore: (() => void) | undefined
export function reset() {
  restore?.()
  restore = undefined
}
export function inspect(front: Shape, under: Shape, points: Point[]) {
  if (!front || !under) throw Error('Part missing or ambiguous')
  if (front.contains(under) || under.contains(front))
    throw Error('Use disjoint parts')
  const first = shapes(front),
    second = shapes(under)
  const hits: Hit[] = []
  for (const [x, y] of points) {
    const p = new DOMPoint(x + 0.5, y + 0.5)
    const a = first(p),
      b = second(p)
    let layer: Hit['layer'] = 'neither'
    for (const el of document.elementsFromPoint(p.x, p.y)) {
      if (
        !(el instanceof SVGGraphicsElement) ||
        el instanceof SVGSVGElement ||
        el instanceof SVGGElement ||
        !visible(el)
      )
        continue
      if (front.contains(el)) {
        layer = 'front'
        break
      }
      if (under.contains(el)) {
        layer = 'under'
        break
      }
      const style = getComputedStyle(el)
      if (style.fill === 'none' && style.stroke === 'none') continue
      // A translucent wash can tint the region without hiding the drawing.
      let alpha = Number(style.fillOpacity)
      for (
        let n: Element | null = el;
        n instanceof SVGElement;
        n = n.parentElement
      )
        alpha *= Number(getComputedStyle(n).opacity)
      if (alpha < 1 && style.stroke === 'none') continue
      if (
        a ||
        b ||
        Boolean(
          front.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING,
        )
      )
        throw Error('Protected strip obscured by another drawing')
      break
    }
    if ((a || b) && layer === 'neither')
      throw Error('Cannot verify painted layer')
    hits.push({ front: a, under: b, layer, delta: 0 })
  }
  // Opacity keeps the bounding box and neighbouring transforms unchanged.
  temporary(under, 'opacity', '0')
  return hits
}
export function contrast(front: Shape, under: Shape, white: boolean) {
  reset()
  // Hiding both parts would mistake skin painted over skin for an occlusion.
  // Invert their colour without altering alpha, geometry or stack order.
  for (const el of [front, under])
    temporary(el, 'filter', white ? 'brightness(0) invert(1)' : 'invert(1)')
}
function temporary(under: Shape, property: string, value: string) {
  const prior = restore
  const old = under.getAttribute('style')
  restore = () => {
    prior?.()
    if (old === null) under.removeAttribute('style')
    else under.setAttribute('style', old)
  }
  under.style.setProperty(property, value, 'important')
}
async function decode(base64: string) {
  const bytes = Uint8Array.from(atob(base64), (v) => v.charCodeAt(0))
  const bitmap = await createImageBitmap(
    new Blob([bytes], { type: 'image/png' }),
  )
  try {
    const c = document.createElement('canvas')
    c.width = bitmap.width
    c.height = bitmap.height
    const ctx = c.getContext('2d')!
    ctx.drawImage(bitmap, 0, 0)
    return ctx.getImageData(0, 0, c.width, c.height)
  } finally {
    bitmap.close()
  }
}
export async function compare(args: {
  a: string
  b: string
  points: Point[]
  x: number
  y: number
}) {
  const [a, b] = await Promise.all([decode(args.a), decode(args.b)])
  return args.points.map(([x, y]) => {
    const offset = ((y - args.y) * a.width + x - args.x) * 4
    return Math.max(
      ...[0, 1, 2].map((i) =>
        Math.abs(a.data[offset + i]! - b.data[offset + i]!),
      ),
    )
  })
}
