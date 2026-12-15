import { gridMesh } from './surface-mesh'
import { z } from 'zod'
import { finite, unit, type Point } from './art'
import type { surfaceMap } from './surface'

const force = finite.min(-30).max(30)
export const clothFields = {
  cloth: z.enum(['off', 'drape', 'sleeve']).default('off'),
  tick: finite.int().min(0).max(1200).default(0),
  wind: z.tuple([force, force]).default([0, 0]),
  gravity: z.tuple([force, force]).default([0, -2.4]),
  gust: z.tuple([finite.min(0).max(10), finite.positive().max(10)]).default([0, 1]),
  stiffness: unit.default(0.47),
  damping: finite.min(0.1).max(30).default(4.5),
  obstacle: z.tuple([finite, finite, finite.positive().max(5)]).optional(),
}
type Options = z.infer<z.ZodObject<typeof clothFields>>
type SurfaceMap = ReturnType<typeof surfaceMap>
const rows = 12,
  cols = 4,
  stride = cols + 1,
  hz = 120
type Particle = {
  x: number
  y: number
  ox: number
  oy: number
  rest: Point
  pin: boolean
  t: number
  u: number
}
type Link = { a: Particle; b: Particle; length: number; weight: number; structural: boolean }

// A strip of cloth in drawing space. Pin the neckline for drapes and
// both attachment edges for sleeves. Restart at rest on every random seek.
export function simulateCloth(base: SurfaceMap, r: Options) {
  const mesh = gridMesh(base.point, rows, cols)
  const pins: number[] = [],
    nodes: Particle[] = [],
    links: Link[] = []
  const at = (i: number, j: number) => nodes[i * stride + j]!
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const t = i / rows,
        u = (2 * j) / cols - 1,
        rest = mesh.rest[i * stride + j]!,
        [x, y] = rest
      const pin = i === 0 || (i === rows && r.cloth === 'sleeve')
      if (pin) pins.push(nodes.length)
      nodes.push({ x, y, ox: x, oy: y, rest, pin, t, u })
    }
  function join(a: Particle, b: Particle, weight: number, structural = false) {
    const length = Math.hypot(a.x - b.x, a.y - b.y)
    if (length < 1e-8) throw Error('Cloth needs distinct mesh vertices')
    if (!a.pin || !b.pin) links.push({ a, b, length, weight, structural })
  }
  for (let i = 0; i <= rows; i++)
    for (let j = 0; j <= cols; j++) {
      const p = at(i, j)
      if (i) join(p, at(i - 1, j), 1, true)
      if (j) join(p, at(i, j - 1), 1, true)
      if (i && j) {
        const shear = 0.08 + 0.29 * r.stiffness
        join(p, at(i - 1, j - 1), shear)
        join(at(i - 1, j), at(i, j - 1), shear)
      }
      const bend = 0.025 + r.stiffness * 0.26
      if (i > 1) join(p, at(i - 2, j), bend)
      if (j > 1) join(p, at(i, j - 2), bend)
    }
  const drag = Math.exp(-r.damping / hz)
  const [onset, duration] = r.gust
  const exclude = (p: Particle) => {
    if (!r.obstacle) return
    const [x, y, radius] = r.obstacle,
      dx = p.x - x,
      dy = p.y - y,
      d = Math.hypot(dx, dy)
    if (d >= radius) return
    if (p.pin) throw Error('Cloth obstacle overlaps a pinned edge')
    p.x = x + radius * (d ? dx / d : 1)
    p.y = y + radius * (d ? dy / d : 0)
  }
  if (r.obstacle) for (const p of nodes) exclude(p)
  for (let step = 1; step <= r.tick; step++) {
    const time = step / hz
    for (const p of nodes) {
      if (p.pin) continue
      const { x, y, t, u } = p
      const phase = (time - onset - t * 0.093) / duration
      const air =
        phase > 0 && phase < 1
          ? Math.sin(Math.PI * phase) ** 2 * (1 + 0.29 * Math.sin(time * 13 - t * 6 + u * 0.93))
          : 0
      // A soft restoring force models the garment's cut. Edge constraints below
      // preserve the fabric's rest lengths independently of this force.
      const spring = 4 + 24 * r.stiffness
      p.x = x + drag * (x - p.ox) + (r.gravity[0] + air * r.wind[0] + spring * (p.rest[0] - x)) / (hz * hz)
      p.y = y + drag * (y - p.oy) + (r.gravity[1] + air * r.wind[1] + spring * (p.rest[1] - y)) / (hz * hz)
      p.ox = x
      p.oy = y
    }
    for (let pass = 0; pass < 9; pass++) {
      // Alternating sweep order avoids a preferred side during a gust.
      for (let i = 0; i < links.length; i++) {
        const { a, b, length, weight } = links[pass % 2 ? links.length - 1 - i : i]!
        const x = b.x - a.x,
          y = b.y - a.y,
          d = Math.sqrt(x * x + y * y)
        if (!d) continue
        const delta = weight * (1 - length / d) * (a.pin || b.pin ? 1 : 0.5)
        if (!a.pin) {
          a.x += x * delta
          a.y += y * delta
        }
        if (!b.pin) {
          b.x -= x * delta
          b.y -= y * delta
        }
      }
      if (r.obstacle) for (const p of nodes) exclude(p)
    }
  }
  // Interpolate displacements, not absolute points. Tick zero preserves the
  // exact authored curves even between simulation vertices.
  function point(t: number, u: number): Point {
    const a = t * rows,
      b = (Math.min(1, Math.max(-1, u)) + 1) * cols * 0.5
    const i = Math.min(rows - 1, Math.floor(a)),
      j = Math.min(cols - 1, Math.floor(b)),
      f = a - i,
      g = b - j
    const out = base.point(t, u)
    function blend(p: Particle, w: number) {
      out[0] += (p.x - p.rest[0]) * w
      out[1] += (p.y - p.rest[1]) * w
    }
    blend(at(i, j), (1 - f) * (1 - g))
    blend(at(i + 1, j), f * (1 - g))
    blend(at(i, j + 1), (1 - f) * g)
    blend(at(i + 1, j + 1), f * g)
    return out
  }
  const positions = nodes.map((p): Point => [p.x, p.y])
  const maxPinDrift = Math.max(
    ...pins.map((i) => Math.hypot(nodes[i]!.x - nodes[i]!.rest[0], nodes[i]!.y - nodes[i]!.rest[1])),
  )
  const maxStrain = Math.max(
    ...links
      .filter((l) => l.structural)
      .map(({ a, b, length }) => Math.abs(Math.hypot(b.x - a.x, b.y - a.y) / length - 1)),
  )
  if (!Number.isFinite(maxStrain)) throw Error('Cloth simulation diverged')
  return {
    map: { ...base, point },
    controls: { rows, cols, hz, tick: r.tick, pins, positions, maxPinDrift, maxStrain, mesh: { ...mesh, positions } },
  }
}
