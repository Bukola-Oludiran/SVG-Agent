import { nibFields, sweepNib, type NibBudget } from './nib'
import { detailRecipe, details } from './details'
import { z } from 'zod'
import type { Document, PathCmd, Shape } from '../ir/types'
import { mulberry32 } from '../compile/prng'
import { unionRings, multiPolygonToRings, ringsToCommands } from '../compile/booleans'
import { buildArcTable, sampleArc } from '../geometry/path'

const unit = z.number().finite().min(0).max(1)
const name = z.string().regex(/^[A-Za-z][\w-]{0,54}$/)
export const inkRecipe = z
  .object({
    ...nibFields,
    type: z.literal('ink'),
    brush: z.enum(['anime-ink', 'liner', 'calligraphy', 'dry-ink']),
    width: z.number().finite().positive(),
    profile: name.optional(),
    stops: z.array(unit).min(2).max(64).optional(),
    bias: z.number().finite().min(-1).max(1).optional(),
    cap: z.enum(['round', 'flat']).optional(),
    pressure: z.array(unit).min(2).max(64).optional(),
    smoothing: unit.optional(),
    angle: z.number().finite().optional(),
    aspect: unit.min(0.05).optional(),
    texture: unit.optional(),
    seed: z.number().int().min(0).max(4294967295).optional(),
  })
  .strict()
export type InkRecipe = z.infer<typeof inkRecipe>
export const inkProfile = inkRecipe.omit({ type: true, profile: true, width: true }).extend({ id: name })
export type InkProfile = z.infer<typeof inkProfile>
export const brushRecipe = z.discriminatedUnion('type', [inkRecipe, detailRecipe])
export type BrushRecipe = z.infer<typeof brushRecipe>
const presets = {
  'anime-ink': { pressure: [0, 0.8, 1, 0.62, 0], aspect: 1, texture: 0 },
  liner: { pressure: [1, 1], aspect: 1, texture: 0 },
  calligraphy: { pressure: [0.15, 1, 1, 0.15], aspect: 0.24, texture: 0 },
  'dry-ink': { pressure: [0, 1, 0.9, 0.8, 0], aspect: 0.8, texture: 0.48 },
}

export function spine(commands: PathCmd[], width: number, vectorNib = false) {
  if (
    commands.length < 2 ||
    commands.length > 128 ||
    commands[0]?.op !== 'M' ||
    commands.some((c, i) => c.op === 'Z' || (i > 0 && c.op === 'M'))
  )
    throw Error('Brush needs a single open M/L/Q/C path with 2–128 commands')
  // Resolve the inside of broad rotating nibs at the sheet’s 400% inspection scale.
  const tab = buildArcTable(commands, vectorNib ? Math.min(width / 480, 0.0002) : width / 120)
  if (!Number.isFinite(tab.total) || tab.total < 1e-9 || tab.pts.length > 2048)
    throw Error('Degenerate or overly complex brush spine')
  return tab
}

export type PressureCurve = { stops: number[]; at: (t: number) => number }
export function pressureCurve(r: InkRecipe): PressureCurve {
  const preset = presets[r.brush]
  const pressure = r.pressure ?? preset.pressure
  const stops = r.stops ?? pressure.map((_, i) => i / (pressure.length - 1))
  if (
    stops.length !== pressure.length ||
    stops[0] !== 0 ||
    stops.at(-1) !== 1 ||
    stops.some((v, i) => i && v - stops[i - 1]! < 1e-6)
  )
    throw Error('Pressure stops must match pressure and increase from 0 to 1')
  if (!pressure.some(Boolean)) throw Error('Ink pressure cannot be all zero')
  const smooth = r.smoothing ?? 0.65
  function at(t: number) {
    let k = 0
    while (k < stops.length - 2 && t > stops[k + 1]!) k++
    const u = r.stops ? (t - stops[k]!) / (stops[k + 1]! - stops[k]!) : t * (pressure.length - 1) - k
    const mix = u + smooth * (u * u * (3 - 2 * u) - u)
    return pressure[k]! * (1 - mix) + pressure[k + 1]! * mix
  }
  return { stops, at }
}

export function inkOutline(commands: PathCmd[], input: InkRecipe, id = '', budget?: NibBudget): PathCmd[] {
  const r = inkRecipe.parse(input)
  const tab = spine(commands, r.width, !!r.nib)
  if (r.profile) throw Error('Resolve the brush profile before outlining')
  const curve = pressureCurve(r)
  if (r.nib) return sweepNib(tab, r, curve, id, budget)
  if (
    r.pivot ||
    r.orientation ||
    r.spacing != null ||
    r.dry != null ||
    r.sizeJitter != null ||
    r.angleJitter != null
  )
    throw Error('Vector nib settings require a nib')
  const { stops } = curve
  const preset = presets[r.brush]
  const angle = ((r.angle ?? 35) * Math.PI) / 180,
    aspect = r.aspect ?? preset.aspect
  const rand = mulberry32(r.seed ?? 1)
  const texture = r.texture ?? preset.texture
  // Include corners and pressure knots exactly. Use a fixed sampling floor even for a straight line.
  const fractions = [
    ...tab.cum.map((s) => s / tab.total),
    ...stops,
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
    const force = curve.at(fractions[i]!)
    const radius =
      force * r.width * 0.5 * Math.hypot(Math.sin(angle - theta), aspect * Math.cos(angle - theta))
    const offset = (a: number, amount: number) => [
      center.x + amount * Math.cos(a),
      center.y + amount * Math.sin(a),
    ]
    const grain = () => radius * (1 + texture * (rand() - 0.5) * 0.6)
    const a = grain() * (1 + (r.bias ?? 0)),
      b = grain() * (1 - (r.bias ?? 0))
    left.push(offset(theta + Math.PI / 2, a))
    right.push(offset(theta - Math.PI / 2, b))
    if (radius && r.cap !== 'flat' && (i === 0 || i === points.length - 1)) {
      const end = i === 0 ? 0 : 1
      for (let j = 1; j < 12; j++) {
        const q = offset(
          theta + ((end ? 1 : -1) * Math.PI) / 2 - (Math.PI * j) / 12,
          r.bias == null ? radius : (a + b) / 2,
        )
        const shift = r.bias == null ? 0 : (a - b) / 2
        caps[end]!.push([q[0]! - Math.sin(theta) * shift, q[1]! + Math.cos(theta) * shift])
      }
    }
  }
  const ring = [...left, ...caps[1]!, ...right.reverse(), ...caps[0]!]
  const outline = ringsToCommands(multiPolygonToRings(unionRings([ring])))
  if (!outline.length) throw Error('Empty ink outline')
  return outline
}

export function resolveInk(brush: InkRecipe, profiles: Map<string, InkProfile>): InkRecipe {
  if (!brush.profile) return brush
  const profile = profiles.get(brush.profile)
  if (!profile) throw Error('Unknown InkBrush ' + brush.profile)
  const { id, ...defaults } = profile
  const { profile: ref, ...local } = brush
  return { ...defaults, ...local, brush: profile.brush }
}

// Lower before boolean construction, preserving the original centerline for editing.
export function expandBrushes(doc: Document): Document {
  const names = new Set<string>()
  const generated = new Set<string>()
  const profiles = new Map<string, InkProfile>()
  for (const recipe of doc.brushes ?? []) {
    const v = inkProfile.parse(recipe)
    if (profiles.has(v.id)) throw Error('Duplicate InkBrush ' + v.id)
    profiles.set(v.id, v)
  }
  const budget = { remaining: 16384 }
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
      const recipe = resolveInk(brush, profiles)
      return {
        ...rest,
        brushOutline: true,
        commands: inkOutline(shape.commands, recipe, shape.id, budget),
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
