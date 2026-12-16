import { dynamicsSchema, tick } from '../../motion/dynamics/recipe'
import { simulate, type Checkpoint } from '../../motion/dynamics/solver'
import type { Pose } from './pose'
import { add, type Course, type XY } from './plan'

// An optional neck tie reuses the cloth solver. Work in a partly co-moving
// frame so a long pan never enters the simulation as a force. Keep the same
// clock across cuts and feed the solver bounded pin lists with checkpoints.
export function drape(p: Course, rows: Pose[]) {
  const tie = p.body.ribbon
  if (!tie) return
  const first = rows[0]!.origin
  const root = (r: Pose) => add(r.shoulder, [2, -16])
  const pins = rows.map((r) => ({
    time: r.frame / p.fps,
    point: add(root(r), [
      ((r.origin[0] - first[0]) * 0.52 * p.direction) / p.body.scale,
      ((r.origin[1] - first[1]) * 0.56) / p.body.scale,
    ]),
  }))
  const rest = Array.from({ length: 8 }, (_, i): XY => [
    (-tie.length * i) / 6,
    -Math.sin(i / 3) * 9 - 2.8 * i,
  ])
  let prior: Checkpoint | undefined
  for (let start = 0; start < rows.length; start += 250) {
    const end = Math.min(rows.length, start + 250)
    const recipe = dynamicsSchema.parse({
      version: 1,
      solver: 'pbd-1',
      seed: 9,
      duration: rows.length / p.fps,
      warmup: 0.5,
      gravity: [-550, 230],
      gusts: [{ start: 0, end: rows.length / p.fps, force: [-430, -120] }],
      chains: [
        {
          family: 'ribbon',
          damping: 7,
          stiffness: 90,
          windage: 1,
          flutter: 2,
          rest,
          targets: rest.slice(1).map((_, i) => 'ribbon-' + i),
          pins: start
            ? [pins[0]!, ...pins.slice(start - 1, end)]
            : pins.slice(0, end),
        },
      ],
    })
    const step = start ? tick(pins[start - 1]!.time) + 1 : 0
    const result = simulate(recipe, step, tick(pins[end - 1]!.time), prior)
    prior = result.checkpoint
    for (let f = start; f < end; f++) {
      const row = rows[f]!,
        pin = pins[f]!,
        sample = result.samples[tick(pin.time) - step]!.values
      const [x, y] = root(row)
      row.ribbon = rest
        .slice(0, -1)
        .map(([a, b], j) => [
          x + a + sample[3 * j]! - pin.point[0],
          y + b - sample[3 * j + 1]! - pin.point[1],
        ])
    }
  }
}
