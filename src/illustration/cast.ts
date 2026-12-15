import { z } from 'zod'
import { hex, unit, finite, group, path, M, L, C, Z } from './art'
import { IDENT, apply, mul, compose, invert, translate, rotate, scale, type Mat } from '../coords/mat'
import type { Shape, Transform, PathCmd } from '../ir/types'
import type { Design } from './design'

export const castShadow = z
  .object({
    type: z.literal('CastShadow'),
    caster: z
      .string()
      .trim()
      .regex(/^[a-zA-Z][\w-]*(?: +[a-zA-Z][\w-]*){0,15}$/),
    receiver: z.string().regex(/^[a-zA-Z][\w-]*$/),
    separation: finite.min(0).max(4).default(0.09),
    tint: hex.default('#411947'),
    strength: unit.default(0.35),
  })
  .strict()

export function matrix(t?: Transform) {
  const p = t?.translate,
    s = t?.scale
  return compose(
    p ? translate(p.x, p.y) : IDENT,
    rotate(t?.rotate ?? 0),
    typeof s === 'number' ? scale(s) : s ? scale(s.x, s.y) : IDENT,
  )
}
export function silhouette(s: Shape): PathCmd[] {
  if (s.kind === 'path' && !s.brush && s.commands.at(-1)?.op === 'Z') return s.commands
  if (s.kind === 'polygon')
    return [M(s.points[0]!.x, s.points[0]!.y), ...s.points.slice(1).map((p) => L(p.x, p.y)), Z]
  if (s.kind === 'circle' || s.kind === 'ellipse') {
    const { x, y } = s.center,
      a = s.kind === 'circle' ? s.r : s.rx,
      b = s.kind === 'circle' ? s.r : s.ry
    const u = a * 0.55228475,
      v = b * 0.55228475
    return [
      M(x + a, y),
      C(x + a, y + v, x + u, y + b, x, y + b),
      C(x - u, y + b, x - a, y + v, x - a, y),
      C(x - a, y - v, x - u, y - b, x, y - b),
      C(x + u, y - b, x + a, y - v, x + a, y),
      Z,
    ]
  }
  throw Error('Cast a closed path, ellipse, circle, polygon, surface, garment or hair lock: ' + s.id)
}
export function projectPath(commands: PathCmd[], m: Mat) {
  return commands.map((c): PathCmd => {
    if (c.op === 'Z') return c
    const to = apply(m, c.to)
    if (c.op === 'C') return { ...c, to, c1: apply(m, c.c1), c2: apply(m, c.c2) }
    if (c.op === 'Q') return { ...c, to, c: apply(m, c.c) }
    return { ...c, to }
  })
}

// Run after expansion. The caster and receiver may live in different local
// frames. The receiver's light is defined in its own drawing units.
export function castShadows(
  shapes: Shape[],
  recipes: Map<string, Design>,
  controls: Record<string, unknown>,
  reserve: (id: string) => void,
) {
  const nodes = new Map<string, { s: Shape; m: Mat }>()
  function index(s: Shape, parent: Mat) {
    const m = mul(parent, matrix(s.transform))
    if (s.id) nodes.set(s.id, { s, m })
    if (s.kind === 'group') s.children.forEach((c) => index(c, m))
  }
  shapes.forEach((s) => index(s, IDENT))
  let remaining = 200000
  for (const [id, r] of recipes) {
    if (r.type !== 'CastShadow') continue
    const dest = recipes.get(r.receiver)
    const paint = nodes.get(r.receiver + '-paint')
    if (
      !dest ||
      !['Surface', 'Garment'].includes(dest.type) ||
      !('key' in dest) ||
      paint?.s.kind !== 'group' ||
      !paint.s.clip
    )
      throw Error('Expected a Surface or Garment receiver: ' + r.receiver)
    const [x, y, z] = dest.key
    if (z <= 0.01) throw Error('CastShadow requires positive key depth above .01')
    const dx = (-r.separation * x) / z,
      dy = (-r.separation * y) / z
    const toLocal = mul(translate(dx, dy), invert(paint.m))
    const names = r.caster.split(/ +/).flatMap((source) => {
      const recipe = recipes.get(source)
      if (recipe?.type === 'HairLock')
        return Array.from({ length: recipe.clumps }, (_, i) => source + '-lock-' + i + '-base')
      if (recipe?.type === 'Surface' || recipe?.type === 'Garment') return [source + '-base']
      return [source]
    })
    const name = 'shadow-' + id
    reserve(name)
    const paths = names.map((key, i) => {
      const obj = nodes.get(key)
      if (!obj || key === r.receiver + '-base')
        throw Error('Unknown or self-referencing shadow caster ' + key)
      const commands = silhouette(obj.s)
      if ((remaining -= commands.length) < 0) throw Error('Shadow geometry budget exceeded')
      const part = name + '-' + i
      reserve(part)
      return path(part, projectPath(commands, mul(toLocal, obj.m)), r.tint)
    })
    // Group opacity avoids darkening overlaps between locks of the same fringe.
    paint.s.children.push({ ...group(name, paths), paint: { opacity: r.strength } })
    controls[id] = { receiver: r.receiver, casters: names, offset: [dx, dy], layer: name }
  }
}
