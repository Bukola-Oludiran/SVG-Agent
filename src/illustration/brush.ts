import { detailRecipe, details } from './details'
import { z } from 'zod'
import type { Document, PathCmd, Shape } from '../ir/types'
import { mulberry32 } from '../compile/prng'
import { unionRings, multiPolygonToRings, ringsToCommands } from '../compile/booleans'
import { buildArcTable, sampleArc } from '../geometry/path'

const unit = z.number().finite().min(0).max(1)
export const inkRecipe = z
  .object({
    type: z.literal('ink'),
    brush: z.enum(['anime-ink', 'liner', 'calligraphy', 'dry-ink']),
    width: z.number().finite().positive(),
    pressure: z.array(unit).min(2).max(64).optional(),
    smoothing: unit.optional(),
    angle: z.number().finite().optional(),
    aspect: unit.min(0.05).optional(),
    texture: unit.optional(),
    seed: z.number().int().min(0).max(4294967295).optional(),
  })
  .strict()
export const brushRecipe = z.discriminatedUnion('type', [inkRecipe, detailRecipe])
export type BrushRecipe = z.infer<typeof brushRecipe>
const presets = {
  'anime-ink': { pressure: [0, 0.8, 1, 0.62, 0], aspect: 1, texture: 0 },
  liner: { pressure: [1, 1], aspect: 1, texture: 0 },
  calligraphy: { pressure: [0.15, 1, 1, 0.15], aspect: 0.24, texture: 0 },
  'dry-ink': { pressure: [0, 1, 0.9, 0.8, 0], aspect: 0.8, texture: 0.48 },
}

export function spine(commands: PathCmd[], width: number) {
  if (
    commands.length < 2 ||
    commands.length > 128 ||
    commands[0]?.op !== 'M' ||
    commands.some((c, i) => c.op === 'Z' || (i > 0 && c.op === 'M'))
  )
    throw Error('Brush needs a single open M/L/Q/C path with 2–128 commands')
  const tab = buildArcTable(commands, width / 120)
  if (!Number.isFinite(tab.total) || tab.total < 1e-9 || tab.pts.length > 2048)
    throw Error('Degenerate or overly complex brush spine')
  return tab
}

export function inkOutline(commands: PathCmd[], input: z.infer<typeof inkRecipe>): PathCmd[] {
  const r = inkRecipe.parse(input)
  const tab = spine(commands, r.width)
  const preset = presets[r.brush]
  const pressure = r.pressure ?? preset.pressure
  if (!pressure.some(Boolean)) throw Error('Ink pressure cannot be all zero')
  const angle = ((r.angle ?? 35) * Math.PI) / 180,
    aspect = r.aspect ?? preset.aspect
  const smooth = r.smoothing ?? 0.65,
    rand = mulberry32(r.seed ?? 1)
  const texture = r.texture ?? preset.texture
  // Include corners and pressure knots exactly. Use a fixed sampling floor even for a straight line.
  const fractions = [
    ...tab.cum.map((s) => s / tab.total),
    ...pressure.map((_, i) => i / (pressure.length - 1)),
    ...Array.from({ length: 97 }, (_, i) => i / 96),
  ]
    .sort((a, b) => a - b)
    .filter((s, i, xs) => !i || s - xs[i - 1]! > 1e-10)
  fractions[fractions.length - 1] = 1
  const points = fractions.map((t) => sampleArc(tab, t * tab.total)!)
  const left: number[][] = [],
    right: number[][] = []
  const caps: number[][][] = [[], []]
  for (const [i, center] of points.entries()) {
    const prev = points[i - 1] ?? center,
      next = points[i + 1] ?? center
    const theta = Math.atan2(next.y - prev.y, next.x - prev.x)
    const t = fractions[i]! * (pressure.length - 1),
      k = Math.min(pressure.length - 2, Math.floor(t)),
      u = t - k
    const mix = u + smooth * (u * u * (3 - 2 * u) - u)
    const force = pressure[k]! * (1 - mix) + pressure[k + 1]! * mix
    const radius =
      force * r.width * 0.5 * Math.hypot(Math.sin(angle - theta), aspect * Math.cos(angle - theta))
    const offset = (a: number, amount: number) => [
      center.x + amount * Math.cos(a),
      center.y + amount * Math.sin(a),
    ]
    const grain = () => radius * (1 + texture * (rand() - 0.5) * 0.6)
    left.push(offset(theta + Math.PI / 2, grain()))
    right.push(offset(theta - Math.PI / 2, grain()))
    if (radius && (i === 0 || i === points.length - 1)) {
      const end = i === 0 ? 0 : 1
      for (let j = 1; j < 12; j++)
        caps[end]!.push(offset(theta + ((end ? 1 : -1) * Math.PI) / 2 - (Math.PI * j) / 12, radius))
    }
  }
  const ring = [...left, ...caps[1]!, ...right.reverse(), ...caps[0]!]
  const outline = ringsToCommands(multiPolygonToRings(unionRings([ring])))
  if (!outline.length) throw Error('Empty ink outline')
  return outline
}

// Lower before boolean construction, preserving the original centerline for editing.
export function expandBrushes(doc: Document): Document {
  const names = new Set<string>()
  const generated = new Set<string>()
  let remaining = 4096
  function visit(shape: Shape): Shape {
    if (shape.id) names.add(shape.id)
    if (shape.kind === 'path' && shape.brush) {
      if (shape.brush.type === 'detail') {
        const r = detailRecipe.parse(shape.brush)
        const region = doc.defs?.find((d) => d.kind === 'clipPath' && d.id === r.region)
        const group = details(
          shape,
          r,
          shape.commands.length ? spine(shape.commands, r.size) : undefined,
          region?.kind === 'clipPath' ? region.shape : undefined,
        )
        remaining -= group.children.length
        if (remaining < 0) throw Error('Exceeded 4096 detail marks per drawing')
        for (const mark of group.children) {
          if (generated.has(mark.id!)) throw Error('Duplicate detail mark ' + mark.id)
          generated.add(mark.id!)
        }
        return group
      }
      const { brush, ...rest } = shape
      return {
        ...rest,
        brushOutline: true,
        commands: inkOutline(shape.commands, brush),
        paint: { stroke: { kind: 'none' }, fillRule: 'evenodd', ...shape.paint },
      }
    }
    if ('children' in shape) return { ...shape, children: shape.children.map(visit) }
    if ('child' in shape) return { ...shape, child: visit(shape.child) }
    return shape
  }
  const result = {
    ...doc,
    root: { ...doc.root, children: doc.root.children.map(visit) },
    ...(doc.defs ? { defs: doc.defs.map((d) => ('shape' in d ? { ...d, shape: visit(d.shape) } : d)) } : {}),
  }
  for (const id of generated)
    if (names.has(id) || doc.defs?.some((d) => d.id === id)) throw Error('Duplicate detail mark ' + id)
  return result
}
