import { XMLParser } from 'fast-xml-parser'
import {
  IDENT,
  mul,
  translate,
  compose,
  scale,
  rotateAround,
  invert,
  type Mat,
} from '../coords/mat'
import type { CompiledMotion, SvgAsset, Sample } from './core'

export type Point = [number, number]
export function transformPoint([a, b, c, d, e, f]: Mat, [x, y]: Point): Point {
  return [a * x + c * y + e, b * x + d * y + f]
}
function checked(m: Mat) {
  if (!m.every(Number.isFinite) || Math.abs(m[0] * m[3] - m[1] * m[2]) < 1e-12)
    throw Error('Singular or invalid parent transform')
  return m
}

// SVG transform order is significant, including translations before a mirror.
export function restTransform(text: string): Mat {
  let rest = text.trim(),
    m = IDENT
  while (rest) {
    const match =
      /^(matrix|scale|translate|rotate|skewX|skewY)\s*\(([^()]*)\)\s*,?\s*/.exec(
        rest,
      )
    if (!match) throw Error('Unsupported parent transform ' + text)
    const op = match[1]!,
      tokens = match[2]!.trim().split(/\s*,\s*|\s+/)
    if (
      tokens.some((t) => !/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(t))
    )
      throw Error('Invalid parent transform ' + text)
    const args = tokens.map(Number),
      x = args[0]!,
      y = args[1],
      z = args[2]
    let next: Mat
    if (op === 'matrix' && args.length === 6) next = args as unknown as Mat
    else if (op === 'translate' && args.length <= 2) next = translate(x, y ?? 0)
    else if (op === 'scale' && args.length <= 2) next = scale(x, y ?? x)
    else if (op === 'rotate' && [1, 3].includes(args.length))
      next = rotateAround(x, { x: y ?? 0, y: z ?? 0 })
    else if ((op === 'skewX' || op === 'skewY') && args.length === 1) {
      const k = Math.tan((x * Math.PI) / 180)
      next = op === 'skewX' ? [1, 0, k, 1, 0, 0] : [1, k, 0, 1, 0, 0]
    } else throw Error('Invalid arguments for ' + op)
    m = checked(mul(m, next))
    rest = rest.slice(match[0].length)
  }
  return m
}

type Layer = {
  id: string
  transform: string
  documentUnits: boolean
  unsupported: boolean
}
export function svgAncestry(source: string) {
  const index = new Map<string, Layer[]>()
  const visit = (nodes: Record<string, any>[], parents: Layer[]) => {
    for (const node of nodes) {
      for (const [kind, children] of Object.entries(node)) {
        if (!Array.isArray(children)) continue
        const attrs = node[':@'] ?? {},
          id = attrs['@_id'] ?? ''
        const layer: Layer = {
          id,
          transform: attrs['@_transform'] ?? '',
          documentUnits: attrs['@_data-motion-units'] === 'document',
          unsupported:
            (kind === 'svg' &&
              (parents.length > 0 || !!attrs['@_transform'])) ||
            ['defs', 'symbol', 'clipPath', 'mask'].includes(kind) ||
            !!attrs['@_transform-origin'] ||
            /(?:transform(?:-origin)?|rotate|scale|translate)\s*:/i.test(
              attrs['@_style'] ?? '',
            ),
        }
        const path = [...parents, layer]
        if (id) {
          if (index.has(id)) throw Error('Duplicate part ' + id)
          index.set(id, path)
        }
        visit(children, path)
      }
    }
  }
  visit(
    new XMLParser({
      preserveOrder: true,
      ignoreAttributes: false,
      parseAttributeValue: false,
      processEntities: false,
    }).parse(source),
    [],
  )
  return (id: string) => {
    const path = index.get(id)
    if (!path) throw Error('Missing target ' + id)
    if (path.some((n) => n.unsupported))
      throw Error('Unsupported SVG coordinate space for ' + id)
    return path
  }
}

// Mirrors svgRenderer: pivots are resolved in the rest pose, then local
// scale, parent-space rotation and document-unit translation are applied.
export function svgChainSpace(
  asset: SvgAsset,
  motion: CompiledMotion,
  upper: string,
  lower: string,
  prop?: string,
) {
  const path = svgAncestry(asset.source)
  const arm = path(upper),
    end = path(lower)
  const active = new Set(
    motion.tracks
      .filter((t) => !['opacity', 'visible'].includes(t.property))
      .map((t) => t.target),
  )
  for (const preset of motion.spec.presets)
    if (preset.verb === 'blink') active.add(preset.target)
  if (end[arm.length - 1] !== arm.at(-1))
    throw Error('Lower group must be a child of upper group')
  if (end.slice(arm.length - 1).some((l) => l.transform || active.has(l.id)))
    throw Error(
      'Keep the chain in one rest plane. Move transforms to an outer group.',
    )
  if (prop) {
    const item = path(prop)
    if (
      !item.at(-1)!.documentUnits ||
      item.some(
        (l) =>
          l.transform || active.has(l.id) || l.id === upper || l.id === lower,
      ) ||
      end.some((l) => l.id === prop)
    )
      throw Error('Use an independent prop with data-motion-units="document"')
  }
  return composeSpace(arm.slice(0, -1), motion, active, asset)
}

// Resolve a reference on an independently animated SVG target, including its
// own transform. Share the same pivot and unit rules as the IK parent chain.
export function svgTargetSpace(
  asset: SvgAsset,
  motion: CompiledMotion,
  id: string,
) {
  const active = new Set(
    motion.tracks
      .filter((t) => !['opacity', 'visible'].includes(t.property))
      .map((t) => t.target),
  )
  for (const preset of motion.spec.presets)
    if (preset.verb === 'blink') active.add(preset.target)
  return composeSpace(svgAncestry(asset.source)(id), motion, active, asset)
}

function composeSpace(
  path: Layer[],
  motion: CompiledMotion,
  active: Set<string>,
  asset: SvgAsset,
) {
  let rest = IDENT
  const layers = path.map((layer) => {
    const parent = rest,
      local = restTransform(layer.transform)
    rest = checked(mul(parent, local))
    return {
      ...layer,
      local,
      parentInverse: invert(parent),
      restInverse: invert(rest),
    }
  })
  const moving = layers.some((l) => active.has(l.id))
  if (layers[0] && active.has(layers[0].id))
    throw Error('Move the SVG root animation onto a group')
  const at = (time: number) => {
    if (!moving) return rest
    const samples = motion.sample(time)
    let world = IDENT
    for (const l of layers) {
      let m = l.local,
        dx = 0,
        dy = 0
      const pivot = (s: Sample, local: boolean): Point => {
        const p = s.pivot ?? asset.anchors?.[l.id]
        if (p?.kind === 'root') return local ? [0, 0] : [l.local[4], l.local[5]]
        if (p?.kind !== 'point' || p.space !== 'document')
          throw Error('Use a document or root pivot for parent ' + l.id)
        return transformPoint(local ? l.restInverse : l.parentInverse, [
          p.x,
          p.y,
        ])
      }
      const own = samples.filter((s) => s.target === l.id)
      for (const s of own) {
        if (s.property === 'scaleX' || s.property === 'scaleY') {
          const [x, y] = pivot(s, true)
          m = compose(
            m,
            translate(x, y),
            scale(
              s.property === 'scaleX' ? s.value : 1,
              s.property === 'scaleY' ? s.value : 1,
            ),
            translate(-x, -y),
          )
        }
      }
      for (const s of own) {
        if (s.property === 'rotation') {
          const [x, y] = pivot(s, false)
          m = mul(rotateAround(s.value, { x, y }), m)
        }
        if (s.property === 'x' || s.property === 'y') {
          if (!l.documentUnits)
            throw Error(
              'Moving parent ' +
                l.id +
                ' requires data-motion-units="document"',
            )
          if (s.property === 'x') dx = s.value
          else dy = -s.value
        }
        if (s.property === 'angle')
          throw Error('Mesh angle on SVG parent ' + l.id)
      }
      const [a, b, c, d] = l.parentInverse
      world = checked(
        compose(world, translate(a * dx + c * dy, b * dx + d * dy), m),
      )
    }
    return world
  }
  return { rest, at }
}
