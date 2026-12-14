import { z } from 'zod'
import type { Camera, FilmProject } from './core'

export const particleLimit = 1200
const fraction = z.number().finite().min(0).max(1)
const coordinate = z.number().finite().min(-100000).max(100000)
const vector = z.tuple([coordinate, coordinate])
const frame = z.number().int().min(-10000000).max(10000000)
const emitter = z
  .object({
    id: z.string().min(1).max(128),
    kind: z.enum(['spark', 'mist', 'petal']),
    seed: z.number().int().min(0).max(0xffffffff),
    count: z.number().int().nonnegative().max(1000000),
    birth: z
      .tuple([frame, frame])
      .refine(([a, b]) => a < b, 'Birth end must follow start'),
    lifetime: z.number().int().positive().max(1000000),
    origin: vector,
    spread: z.tuple([coordinate.nonnegative(), coordinate.nonnegative()]),
    velocity: vector,
    wind: vector,
    depth: fraction,
    size: z
      .tuple([coordinate.positive().max(512), coordinate.positive().max(512)])
      .refine(([a, b]) => a <= b, 'Size range is reversed'),
    color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
    opacity: fraction.default(1),
  })
  .strict()
export const particleSchema = z
  .object({
    version: z.literal(1),
    // Age the same emitters across cuts without changing the artwork clock.
    frameOffset: frame.nonnegative().optional(),
    fadeOut: z
      .tuple([frame.nonnegative(), frame.nonnegative()])
      .refine(([start, end]) => start < end, 'Invalid particle fade interval')
      .optional(),
    density: fraction.default(1),
    previewDensity: fraction.default(0.35),
    maxActive: z
      .number()
      .int()
      .min(0)
      .max(particleLimit)
      .default(particleLimit),
    emitters: z
      .array(emitter)
      .max(64)
      .refine(
        (items) => new Set(items.map((e) => e.id)).size === items.length,
        'Duplicate particle emitter',
      ),
  })
  .strict()
export type ParticlePlan = z.infer<typeof particleSchema>
export type ParticleQuality = 'final' | 'preview' | 'reduced'
export type Particle = {
  id: string
  kind: ParticlePlan['emitters'][number]['kind']
  color: string
  x: number
  y: number
  size: number
  angle: number
  turn: number
  opacity: number
}

// Allocate in proportion to each emitter's population. Prefix sums guarantee
// an exact total even when most emitters are very small.
function allocation(plan: ParticlePlan, quality: ParticleQuality) {
  const slots = plan.emitters.reduce((n, e) => n + e.count, 0)
  const requested = Math.floor(slots * plan.density)
  const final = Math.min(requested, plan.maxActive)
  const limit =
    quality === 'reduced'
      ? 0
      : quality === 'preview'
        ? Math.floor(final * plan.previewDensity)
        : final
  const reasons: string[] = []
  if (requested > final) reasons.push('active-cap')
  if (limit < final)
    reasons.push(quality === 'reduced' ? 'reduced-motion' : 'preview-density')
  let prefix = 0,
    previous = 0
  const counts = plan.emitters.map((e) => {
    prefix += e.count
    const end = Math.floor((prefix * final) / (slots || 1))
    const count = end - previous
    previous = end
    return count
  })
  // Downsample final slots, so every preview particle exists in the final.
  prefix = previous = 0
  const selected = counts.map((n) => {
    prefix += n
    const end = Math.floor((prefix * limit) / (final || 1))
    const amount = end - previous
    previous = end
    return amount
  })
  return { quality, requested, limit, reasons, selected }
}
export function particleReport(
  plan: ParticlePlan,
  quality: ParticleQuality = 'final',
) {
  return allocation(plan, quality)
}

// A stateless integer mixer. Each lane is keyed by slot and generation, never
// by render order, the last frame, density, or how many neighbors were culled.
function random(seed: number, slot: number, generation: number, lane: number) {
  let n =
    seed ^
    Math.imul(slot + 1, 0x9e3779b1) ^
    Math.imul(generation, 0x85ebca6b) ^
    Math.imul(lane, 0xc2b2ae35)
  n = Math.imul(n ^ (n >>> 16), 0x7feb352d)
  n = Math.imul(n ^ (n >>> 15), 0x846ca68b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}
type View = Pick<FilmProject, 'width' | 'height' | 'fps'>
export function sampleParticles(
  plan: ParticlePlan,
  view: View,
  camera: Camera,
  localFrame: number,
  quality: ParticleQuality = 'final',
) {
  if (!Number.isSafeInteger(localFrame) || localFrame < 0)
    throw Error('Invalid particle frame')
  const particleFrame = localFrame + (plan.frameOffset ?? 0)
  if (!Number.isSafeInteger(particleFrame))
    throw Error('Invalid particle frame')
  // The dissolve belongs to the outgoing shot. The simulation keeps advancing.
  let opacity = 1
  if (plan.fadeOut) {
    const [start, end] = plan.fadeOut
    const t = Math.min(1, Math.max(0, (localFrame - start) / (end - start)))
    opacity = (1 + Math.cos(Math.PI * t)) / 2
  }
  const report = allocation(plan, quality)
  const particles: Particle[] = []
  let active = 0
  const halfX = view.width / 2,
    halfY = view.height / 2
  const layers = plan.emitters
    .map((e, i) => ({ e, count: report.selected[i]! }))
    .sort((a, b) => a.e.depth - b.e.depth)
  for (const { e, count } of layers) {
    const [start, end] = e.birth
    if (!count || particleFrame < start || particleFrame >= end + e.lifetime)
      continue
    const scale = 1 + e.depth * (camera.scale - 1)
    const cx = halfX + e.depth * (camera.x - halfX),
      cy = halfY + e.depth * (camera.y - halfY)
    for (let i = 0; i < count; i++) {
      const first =
        start +
        Math.floor(random(e.seed, i, 0, 0) * Math.min(e.lifetime, end - start))
      if (particleFrame < first) continue
      const generation = Math.floor((particleFrame - first) / e.lifetime)
      const born = first + generation * e.lifetime
      if (born >= end) continue
      active++
      const rand = (lane: number) => random(e.seed, i, generation, lane)
      const age = (particleFrame - born) / view.fps,
        progress = (particleFrame - born) / e.lifetime
      const size = (e.size[0] + rand(1) * (e.size[1] - e.size[0])) * scale
      const phase = rand(2) * Math.PI * 2,
        speed = 0.76 + 0.48 * rand(3)
      const flutter = e.kind === 'petal' ? 26 : e.kind === 'spark' ? 6 : 12
      const wave = (e.kind === 'petal' ? 2.6 : 1.25) * speed
      const x =
        halfX +
        scale *
          (e.origin[0] -
            cx +
            (rand(4) - 0.5) * e.spread[0] +
            age * (speed * e.velocity[0] + e.wind[0]) +
            flutter * (Math.sin(phase + wave * age) - Math.sin(phase)))
      const y =
        halfY +
        scale *
          (e.origin[1] -
            cy +
            (rand(5) - 0.5) * e.spread[1] +
            age * (speed * e.velocity[1] + e.wind[1]) +
            flutter *
              0.34 *
              (Math.cos(phase + wave * age * 2) - Math.cos(phase)))
      const extent =
        size * (e.kind === 'spark' ? 4 : e.kind === 'mist' ? 2.5 : 1.5)
      if (
        opacity === 0 ||
        x + extent < 0 ||
        y + extent < 0 ||
        x - extent > view.width ||
        y - extent > view.height
      )
        continue
      const fade = Math.min(
        1,
        ((particleFrame - born + 0.5) / e.lifetime) * 6,
        (1 - progress) * 5,
      )
      const turn = phase + age * speed * 3
      particles.push({
        id: JSON.stringify([e.id, i, born]),
        kind: e.kind,
        color: e.color,
        x,
        y,
        size,
        angle: phase + age * (rand(6) - 0.5) * 3,
        turn,
        opacity:
          opacity *
          e.opacity *
          fade *
          (e.kind === 'spark' ? 0.72 + 0.28 * Math.sin(turn) : 1),
      })
    }
  }
  return {
    report: {
      ...report,
      active,
      culled: active - particles.length,
      visible: particles.length,
    },
    particles,
  }
}
