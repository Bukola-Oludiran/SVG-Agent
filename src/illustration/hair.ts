import { z } from 'zod'
import { gradient, M, L, C, Z, group, path, hex, unit, finite, pair, type Drawing, type Point } from './art'
import { buildArcTable, sampleArc } from '../geometry/path'
import { mulberry32 } from '../compile/prng'
import { dynamicsSchema } from '../motion/dynamics/recipe'
import { simulate } from '../motion/dynamics/solver'
import type { Shape, PathCmd } from '../ir/types'

export const hair = z
  .object({
    type: z.literal('HairLock'),
    flow: z.tuple([finite, finite, finite, finite, finite, finite, finite, finite]),
    widths: z.array(finite.min(0).max(10)).min(2).max(24),
    volume: finite.min(0.05).max(3).default(1),
    clumps: finite.int().min(1).max(8).default(1),
    strands: finite.int().min(0).max(24).default(5),
    flyaways: finite.int().min(0).max(10).default(2),
    rootColor: hex.default('#132ca4'),
    tipColor: hex.default('#19c9ff'),
    ink: hex.default('#19173b'),
    shadow: hex.default('#172066'),
    light: hex.default('#95ffff'),
    highlight: unit.default(0.35),
    gloss: unit.default(0.9),
    seed: finite.int().min(0).max(2147483647).default(35),
    scalp: finite.min(0).max(4).default(0),
    spread: finite.min(0).max(4).default(0.28),
    wind: pair.default([0, 0]),
    tick: finite.int().min(0).max(1200).default(0),
    stiffness: finite.min(1).max(500).default(55),
  })
  .strict()

function interpolate(values: number[], t: number) {
  const f = t * (values.length - 1),
    i = Math.min(values.length - 2, Math.floor(f)),
    u = f - i
  return values[i]! * (1 - u) + values[i + 1]! * u
}
const steps = 12
export function drawHair(id: string, r: z.infer<typeof hair>): Drawing {
  const [x, y, a, b, c, d, endX, endY] = r.flow
  const table = buildArcTable([M(x, y), C(a, b, c, d, endX, endY)], 0.00015)
  if (!r.widths.some(Boolean) || table.total < 0.03) throw Error('HairLock needs length and volume')
  // The solver expects screen coordinates. Use a fixed reference scale rather than render pixels.
  const scale = 1000
  const rest = Array.from({ length: steps + 1 }, (_, i): Point => {
    const p = sampleArc(table, table.total * (i / steps))!
    return [p.x * scale, -p.y * scale]
  })
  const chain = {
    family: 'hair',
    targets: rest.slice(1).map((_, i) => id + '-joint-' + i),
    rest,
    damping: 7,
    windage: 1,
    stiffness: r.stiffness,
    flutter: 0,
  }
  const simulation = dynamicsSchema.parse({
    version: 1,
    solver: 'pbd-1',
    duration: 10,
    seed: r.seed,
    gravity: [0, 0],
    gusts: [{ start: 0, end: 1, force: [r.wind[0] * scale, -r.wind[1] * scale] }],
    chains: [chain],
  })
  const state = simulate(simulation, 0, r.tick)
  const deltas = state.checkpoint.chains[0]!.map((p, i) => [
    (p.x - rest[i]![0]) / scale,
    (rest[i]![1] - p.y) / scale,
  ])
  function center(t: number): Point {
    t = Math.max(0, Math.min(1, t))
    if (t === 0) return [x, y]
    const point = sampleArc(table, t * table.total)!
    const f = t * steps,
      i = Math.min(steps - 1, Math.floor(f)),
      v = f - i
    const shift = (axis: number) => {
      const at = (index: number) => deltas[Math.min(steps, Math.max(0, index))]![axis]!
      return (
        at(i) +
        0.5 *
          v *
          (at(i + 1) -
            at(i - 1) +
            v *
              (2 * at(i - 1) -
                5 * at(i) +
                4 * at(i + 1) -
                at(i + 2) +
                v * (3 * (at(i) - at(i + 1)) + at(i + 2) - at(i - 1))))
      )
    }
    return [point.x + shift(0), point.y + shift(1)]
  }
  const parts: Shape[] = [],
    random = mulberry32(r.seed)
  const paintId = id + '-color',
    ramp = gradient(paintId, [r.rootColor, r.tipColor])
  const tip = center(1)
  if (ramp.kind === 'linearGradient') {
    const horizontal = Math.abs(tip[0] - x) > Math.abs(tip[1] - y)
    const forward = horizontal ? tip[0] > x : tip[1] > y
    ramp.from = { x: +(horizontal && !forward), y: +(!horizontal && !forward) }
    ramp.to = { x: +(horizontal && forward), y: +(!horizontal && forward) }
  }
  const widest = Math.max(...r.widths) * r.volume
  const line = Math.min(widest * 0.038, table.total * 0.008)
  const roots: Point[] = [],
    tips: Point[] = []
  for (let j = 0; j < r.clumps; j++) {
    const offset = r.clumps === 1 ? 0 : j / (r.clumps - 1) - 0.5
    const curve = (random() - 0.5) * r.spread
    const key = id + '-lock-' + j
    const sample = (t: number, h: number): Point => {
      const p = center(t),
        left = center(Math.max(0, t - 0.012)),
        right = center(Math.min(1, t + 0.012))
      const angle = Math.atan2(right[1] - left[1], right[0] - left[0])
      const shift = curve * 0.38 * Math.sin(Math.PI * t)
      const seat = offset * (1 - t) * r.scalp,
        rootAngle = Math.atan2(b - y, a - x)
      const delta = shift + h * interpolate(r.widths, t) * r.volume * 0.5
      const fan = offset * t * r.spread,
        dir = Math.atan2(endY - y, endX - x)
      return [
        p[0] - Math.sin(angle) * delta - Math.sin(rootAngle) * seat - Math.sin(dir) * fan,
        p[1] + Math.cos(angle) * delta + Math.cos(rootAngle) * seat + Math.cos(dir) * fan,
      ]
    }
    roots.push(sample(0, 0))
    tips.push(sample(1, 0))
    const ribbon = (
      name: string,
      from: number,
      to: number,
      lo: (t: number) => number,
      hi: (t: number) => number,
      fill: string,
      edge = false,
    ) => {
      const n = Math.max(6, Math.ceil(74 * (to - from)))
      const coords = (i: number) => from + ((to - from) * i) / n
      const cmds: PathCmd[] = []
      for (let i = 0; i <= n; i++) cmds.push((i === 0 ? M : L)(...sample(coords(i), lo(i / n))))
      for (let i = n; i >= 0; i--) cmds.push(L(...sample(coords(i), hi(i / n))))
      return path(key + '-' + name, [...cmds, Z], fill, edge ? r.ink : undefined, line)
    }
    const base = ribbon(
      'base',
      0,
      1,
      () => -1,
      () => 1,
      paintId,
      true,
    )
    const layers: Shape[] = [
      base,
      ribbon(
        'shade',
        0,
        1,
        () => -0.96,
        (u) => -0.79 + 0.42 * Math.sin(Math.PI * u) ** 2,
        r.shadow,
      ),
      ribbon(
        'rim',
        0.04,
        0.98,
        (u) => 0.875 - 0.1 * Math.sin(u * Math.PI),
        () => 0.91,
        r.light,
      ),
    ]
    for (let i = 0; i < r.strands; i++) {
      const h = random() * 1.65 - 0.8,
        start = random() * 0.45,
        bend = (random() - 0.5) * 0.25
      const f = (t: number) => h + Math.sin(t * Math.PI) * bend
      layers.push(
        ribbon(
          'strand-' + i,
          start,
          0.62 + random() * 0.36,
          f,
          (t) => f(t) + 0.026 * Math.sin(t * Math.PI),
          i % 3 === 0 ? r.light : r.ink,
        ),
      )
    }
    if (r.gloss) {
      const mid = Math.max(0.07, Math.min(0.93, r.highlight + offset * 0.074))
      const bands: Shape[] = []
      for (let i = 0; i < 11; i++) {
        const h = -0.79 + i * 0.15,
          width = 0.05 + random() * 0.09
        const pos = mid + 0.037 * h * h - 0.02 * random(),
          length = 0.018 + random() * 0.041
        bands.push(
          ribbon(
            'gloss-' + i,
            pos - 0.009,
            Math.min(1, pos + length),
            (u) => h - 0.13 * u,
            (u) => h - 0.13 * u + width * Math.sin(Math.PI * u),
            i % 4 ? r.light : '#ffffff',
          ),
        )
      }
      layers.push({ ...group('shine-' + key, bands), paint: { opacity: r.gloss } })
    }
    parts.push(group(key, layers))
  }
  for (let i = 0; i < r.flyaways; i++) {
    const sign = i % 2 ? 1 : -1,
      offset = widest * (0.52 + random() * 0.28),
      pts: PathCmd[] = []
    for (let j = 0; j <= 80; j++) {
      const t = j / 80,
        p = center(t),
        q = center(Math.min(t + 0.26, 1)),
        prev = center(Math.max(0, t - 0.26))
      const angle = Math.atan2(q[1] - prev[1], q[0] - prev[0])
      const h = sign * (offset * Math.sin(t * Math.PI) + t * r.spread * 0.27)
      pts.push((j ? L : M)(p[0] - h * Math.sin(angle), p[1] + h * Math.cos(angle)))
    }
    parts.push(path(id + '-loose-' + i, pts, 'none', i % 2 ? r.light : r.ink, line * 0.36))
  }
  return {
    parts,
    defs: [ramp],
    controls: {
      roots,
      tips,
      tick: r.tick,
      maxPinDrift: state.maxPinDrift,
      maxLengthError: state.maxLengthError,
      centerline: rest.map((_, i) => center(i / steps)),
    },
  }
}
