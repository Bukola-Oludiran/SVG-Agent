import { z } from 'zod'
import { hex, finite, pair, color } from './art'
import type { Group, Shape, Def } from '../ir/types'
import { matrix } from './cast'
import { IDENT, mul, invert, rotateAround, type Mat } from '../coords/mat'
import { compileMesh } from './mesh'

export const shadePass = z
  .object({
    pass: z.enum(['light', 'shadow', 'reflected-light', 'highlight']),
    space: z.enum(['material', 'light']).default('material'),
    pivot: pair.default([0, 0]),
    reference: finite.default(0),
    blend: z
      .enum([
        'normal',
        'multiply',
        'screen',
        'overlay',
        'soft-light',
        'darken',
        'lighten',
        'color-dodge',
        'color-burn',
        'difference',
        'exclusion',
        'hard-light',
        'hue',
        'saturation',
        'color',
        'luminosity',
      ])
      .default('normal'),
    backdrop: z.union([hex, z.string().regex(/^url\([A-Za-z][\w-]*\)$/)]).optional(),
  })
  .strict()
export type ShadePass = z.infer<typeof shadePass>

function blendHex(a: string, b: string, screen: boolean) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const x = parseInt(a.slice(i, i + 2), 16),
          y = parseInt(b.slice(i, i + 2), 16)
        return Math.round(screen ? 255 - ((255 - x) * (255 - y)) / 255 : (x * y) / 255)
          .toString(16)
          .padStart(2, '0')
      })
      .join('')
  )
}

function composite(children: Shape[], p: ShadePass) {
  if (p.blend === 'normal') return { children }
  if (p.blend !== 'multiply' && p.blend !== 'screen') return { children, reason: 'unsupported blend' }
  if (!p.backdrop || !hex.safeParse(p.backdrop).success) return { children, reason: 'missing solid backdrop' }
  // Precompute only an isolated flat source. A stack of overlapping marks,
  // strokes or transparent gradients would require the actual backdrop pixels.
  const s = children[0],
    fill = s?.paint?.fill
  if (
    children.length !== 1 ||
    !s ||
    !['path', 'circle', 'ellipse', 'polygon', 'rect'].includes(s.kind) ||
    s.material ||
    s.paint?.filter ||
    (s.kind === 'path' && s.brush) ||
    fill?.kind !== 'hex' ||
    !hex.safeParse(fill.value).success ||
    (s.paint?.stroke && s.paint.stroke.kind !== 'none')
  )
    return { children, reason: 'requires one solid fill without a stroke or effect' }
  return {
    children: [
      { ...s, paint: { ...s.paint, fill: color(blendHex(fill.value, p.backdrop, p.blend === 'screen')) } },
    ],
  }
}

export function localLight(m: Mat, angle: number) {
  const [a, b, c, d] = invert(m)
  const theta = ((angle % 360) * Math.PI) / 180
  const x = Math.cos(theta),
    y = Math.sin(theta)
  return Math.atan2(b * x + d * y, a * x + c * y)
}

export function expandShading(
  root: Group,
  angle: number | undefined,
  defs: Def[],
  controls: Record<string, unknown>,
  reserve: (id?: string) => void,
  warnings: string[],
) {
  const budget = { strips: 512, stops: 3072 }
  let remaining = 32
  const register = (s: Shape) => {
    reserve(s.id)
    return s
  }
  function visit(s: Shape, parent: Mat): Shape {
    const m = mul(parent, matrix(s.transform))
    if (s.kind !== 'group') {
      if ('children' in s) return { ...s, children: s.children.map((c) => visit(c, m)) }
      if ('child' in s) return { ...s, child: visit(s.child, m) }
      return s
    }
    const { shade, mesh, ...base } = s
    const id = s.id!
    if (mesh) {
      if (--remaining < 0 || s.children.length)
        throw Error('Use at most 32 meshes and no child shapes on GradientMesh')
      const result = compileMesh(id, mesh, budget)
      for (const d of result.defs) {
        reserve(d.id)
        defs.push(d)
      }
      controls[id] = result.report
      if (result.report.mode === 'linear')
        warnings.push(id + ': linear gradient fallback (' + result.report.reason + ')')
      return { ...base, children: result.parts.map(register) }
    }
    if (!shade) return { ...base, children: s.children.map((c) => visit(c, m)) }
    const p = shadePass.parse(shade)
    const rotation =
      p.space === 'light' && angle != null ? (localLight(m, angle) * 180) / Math.PI - p.reference : 0
    const [u, v] = p.pivot
    const r = rotateAround(rotation, { x: u, y: v })
    const children = s.children.map((c) => visit(c, mul(m, r)))
    const { children: marks, reason } = composite(children, p)
    let output = marks
    if (p.space === 'light') {
      output = [
        register({
          kind: 'group',
          id: id + '-aim',
          transform: { rotate: rotation, translate: { x: r[4], y: r[5] } },
          children: marks,
        }),
      ]
    }
    if (reason) warnings.push(id + ': ' + p.blend + ' rendered as normal opacity (' + reason + ')')
    controls[id] = { ...p, rotation, applied: reason ? 'normal' : p.blend, reason }
    return { ...base, children: output }
  }
  return visit(root, IDENT) as Group
}
