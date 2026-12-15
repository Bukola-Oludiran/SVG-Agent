import type { Element } from '@xmldom/xmldom'
import { inspectSvg, shapes } from '../project/artwork'
import { apply, mul, rotateAround, scale, translate, IDENT, type Mat, type Vec2 } from '../coords/mat'
import { flattenBezier } from '../compile/flatten'
import type { PathCmd } from '../ir/types'
import { segIntersect } from '../geometry/intersect'

type Finding = { code: string; target: string; point?: Vec2; other?: string }
const numbers = (s: string) =>
  s
    .trim()
    .split(/[\s,]+/)
    .map(Number)

// inspectSvg has already checked the transform vocabulary and arity.
export function transform(el: Element, parent: Mat) {
  let m = parent
  for (const [, op, args] of (el.getAttribute('transform') ?? '').matchAll(/(\w+)\s*\(([^)]+)\)/g)) {
    const values = numbers(args!)
    const [x = 0, y, z] = values
    const skew = Math.tan((x * Math.PI) / 180)
    const local: Mat =
      op === 'matrix'
        ? (values as unknown as Mat)
        : op === 'translate'
          ? translate(x, y ?? 0)
          : op === 'scale'
            ? scale(x, y)
            : op === 'rotate'
              ? rotateAround(x, { x: y ?? 0, y: z ?? 0 })
              : op === 'skewX'
                ? [1, 0, skew, 1, 0, 0]
                : [1, skew, 0, 1, 0, 0]
    m = mul(m, local)
  }
  if (!m.every(Number.isFinite)) throw Error('Transform overflow')
  return m
}

// Read the compiler's absolute path dialect. Never silently join separate subpaths.
function contours(el: Element, m: Mat): PathCmd[][] {
  const kind = el.tagName
  if (kind === 'line') {
    const end = (n: number) =>
      apply(m, { x: Number(el.getAttribute('x' + n)), y: Number(el.getAttribute('y' + n)) })
    return [
      [
        { op: 'M', to: end(1) },
        { op: 'L', to: end(2) },
      ],
    ]
  }
  let d = el.getAttribute('d') ?? ''
  if (kind === 'polygon' || kind === 'polyline')
    d = 'M ' + el.getAttribute('points') + (kind === 'polygon' ? ' Z' : '')
  if (d.length > 150000) throw Error('Oversized path')
  const tokens = d.match(/[MLCQZ]|[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?|[^\s,]/gi) ?? []
  let i = 0,
    op = '',
    path: PathCmd[] = []
  const result: PathCmd[][] = []
  function point() {
    const x = Number(tokens[i++]),
      y = Number(tokens[i++])
    if (!Number.isFinite(x + y)) throw Error('Expected coordinates')
    return apply(m, { x, y })
  }
  while (i < tokens.length) {
    if (/^[a-z]$/i.test(tokens[i]!)) op = tokens[i++]!
    if (op === 'M') {
      path = [{ op, to: point() }]
      result.push(path)
      op = 'L'
    } else if (!path.length) throw Error('Missing move')
    else if (op === 'L') path.push({ op, to: point() })
    else if (op === 'Q') path.push({ op, c: point(), to: point() })
    else if (op === 'C') path.push({ op, c1: point(), c2: point(), to: point() })
    else if (op === 'Z') {
      path.push({ op })
      op = ''
    } else throw Error('Unsupported segment')
  }
  return result
}

export function reviewSvg(svg: string, width = 960) {
  const { root, byId } = inspectSvg(svg)
  const box = numbers(root.getAttribute('viewBox') ?? '')
  if (!Number.isInteger(width) || width < 64 || width > 4096) throw Error('Review width must be 64–4096')
  const units = box[2]! / width
  if (
    box.length !== 4 ||
    !box.every(Number.isFinite) ||
    !(units > 0 && box[3]! > 0) ||
    box[3]! / units > 8192
  )
    throw Error('Expected a positive viewBox with a bounded preview height')
  const findings: Finding[] = []
  const ends: { p: Vec2; target: string }[] = []
  let count = 0,
    budget = 2000000,
    truncated = false
  function flag(code: string, target: string, point?: Vec2, other?: string) {
    if (findings.length < 500) findings.push({ code, target, point, other })
    else truncated = true
  }
  function check(path: PathCmd[], id: string, filled: boolean) {
    if (path.length > 2048 || budget <= 0) {
      truncated = true
      return
    }
    const pts = flattenBezier(path, units * 0.2).map(([x, y]) => ({ x: x!, y: y! }))
    if (pts.length < 2) {
      flag('degenerate', id)
      return
    }
    const start = pts[0]!,
      end = pts.at(-1)!
    const gap = Math.hypot(end.x - start.x, end.y - start.y)
    const closed = path.at(-1)?.op === 'Z' || gap === 0
    if (!closed && gap < units) flag('near-closure', id, start)
    if (!closed && !filled) {
      for (const p of [start, end]) {
        for (const q of ends) {
          if (--budget < 0) {
            truncated = true
            return
          }
          const dist = Math.hypot(p.x - q.p.x, p.y - q.p.y)
          if (dist > 1e-8 && dist < units) {
            flag('near-endpoints', id, p, q.target)
            break
          }
        }
        ends.push({ p, target: id })
      }
    }
    if ((closed || filled) && gap > 0) pts.push(start)
    for (let i = 1; i < pts.length; i++)
      for (let j = i + 2; j < pts.length; j++) {
        if (--budget < 0) {
          truncated = true
          return
        }
        const hit = segIntersect(pts[i - 1]!, pts[i]!, pts[j - 1]!, pts[j]!)
        // Shared endpoints of two petals can land just inside [0,1] after
        // rotation. Only interior crossings count, not a deliberate join.
        const eps = 1e-9
        if (hit && hit.tA > eps && hit.tA < 1 - eps && hit.tB > eps && hit.tB < 1 - eps) {
          flag('self-crossing', id, hit.point)
          return
        }
      }
  }
  function walk(el: Element, parent: Mat, fill: string, stroke: string, weight: number) {
    if (['defs', 'mask', 'clipPath'].includes(el.tagName)) return
    const m = transform(el, parent)
    fill = el.getAttribute('fill') ?? fill
    stroke = el.getAttribute('stroke') ?? stroke
    if (el.hasAttribute('stroke-width')) weight = Number(el.getAttribute('stroke-width'))
    if (shapes.has(el.tagName) || el.tagName === 'line') {
      count++
      const id = el.getAttribute('id') || 'element-' + count
      const size = Math.min(Math.hypot(m[0], m[1]), Math.hypot(m[2], m[3]))
      if (stroke !== 'none' && weight * size < 0.5 * units) flag('thin-stroke', id)
      if (['line', 'path', 'polygon', 'polyline'].includes(el.tagName)) {
        try {
          const paths = contours(el, m)
          if (!paths.length) flag('degenerate', id)
          for (const path of paths)
            check(path, id, fill !== 'none' && el.tagName !== 'line' && el.tagName !== 'polyline')
        } catch {
          flag('unchecked-path', id)
        }
      }
    }
    for (let c = el.firstChild; c; c = c.nextSibling)
      if (c.nodeType === 1) walk(c as Element, m, fill, stroke, weight)
  }
  walk(root, IDENT, 'black', 'none', 1)
  for (const [id, el] of byId) {
    if (el.tagName === 'clipPath' && !el.getElementsByTagName('*').length) flag('empty-clip', id)
    const ref = el.getAttribute('clip-path')?.match(/^url\(#(.+)\)$/)?.[1]
    if (ref && byId.get(ref)?.tagName !== 'clipPath') flag('invalid-clip', id)
  }
  return { width, viewBox: box, shapes: count, findings, truncated }
}
