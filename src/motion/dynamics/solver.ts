import {
  forceAt,
  hz,
  pinAt,
  tick,
  type Chain,
  type DynamicsRecipe,
  type Point,
} from './recipe'

function node([x, y]: Point) {
  return { x, y, vx: 0, vy: 0, angle: 0 }
}
type Node = ReturnType<typeof node>
function initial(r: DynamicsRecipe, t: number) {
  return {
    frame: t,
    chains: r.chains.map((c) => {
      const [x, y] = pinAt(c, t / hz)
      return c.rest.map(([a, b]) =>
        node([a + (x - c.rest[0]![0]), b + (y - c.rest[0]![1])]),
      )
    }),
    water: r.water.map((w) => w.targets.map(() => node([0, 0]))),
  }
}
export type Checkpoint = ReturnType<typeof initial>
export type Sample = { frame: number; values: number[] }
function exclude(p: Node, shapes: DynamicsRecipe['collisions'], fixed = false) {
  for (const {
    center: [x, y],
    radius,
  } of shapes) {
    const dx = p.x - x,
      dy = p.y - y,
      d = Math.hypot(dx, dy)
    if (d >= radius) continue
    if (fixed) throw Error('Pinned root inside a collider')
    p.x = x + (d ? dx / d : 1) * radius
    p.y = y + (d ? dy / d : 0) * radius
  }
}
function chainStep(
  r: DynamicsRecipe,
  c: Chain,
  points: Node[],
  t: number,
  warming: boolean,
) {
  const [x, y] = pinAt(c, t / hz)
  const air = forceAt(r, t - tick(c.lag))
  const before = points.map((p) => [p.x, p.y] as Point)
  const lengths: number[] = []
  const drag = Math.exp(-c.damping / hz)
  for (const [i, p] of points.entries()) {
    if (!i) {
      p.x = x
      p.y = y
      exclude(p, r.collisions, true)
      continue
    }
    const [a, b] = c.rest[i]!,
      last = c.rest[i - 1]!
    lengths.push(Math.hypot(a - last[0], b - last[1]))
    // A traveling transverse load makes the free end flutter. Peak pressure
    // near mid-span to avoid snapping the free tip.
    const u = i / (points.length - 1)
    const phase = 2 * Math.PI * ((0.93 * t) / hz - 1.05 * u) + c.lag * 11
    const lift =
      (c.flutter ?? 0) *
      c.windage *
      (0.36 + 0.64 * Math.sin(Math.PI * u)) *
      (Math.sin(phase) + 0.24 * Math.sin(phase * 1.67))
    const ax =
      r.gravity[0] +
      air.x * c.windage -
      air.y * lift +
      (x + a - c.rest[0]![0] - p.x) * c.stiffness
    const ay =
      r.gravity[1] +
      air.y * c.windage +
      air.x * lift +
      (y + b - c.rest[0]![1] - p.y) * c.stiffness
    p.x += (p.vx * drag + ax / hz + (warming ? 0 : air.vx)) / hz
    p.y += (p.vy * drag + ay / hz + (warming ? 0 : air.vy)) / hz
  }
  // Spread curvature over adjacent links before the distance solve.
  // A second difference gives a flexural force with a free tip.
  if (c.flutter)
    for (let i = 1; i < points.length - 1; i++) {
      const a = points[i - 1]!,
        b = points[i]!,
        d = points[i + 1]!
      for (const axis of ['x', 'y'] as const) {
        const bend = 0.025 * (a[axis] + d[axis] - 2 * b[axis])
        if (i > 1) a[axis] -= bend
        b[axis] += 2 * bend
        d[axis] -= bend
      }
    }
  // Project both endpoints, except the root. Stop early on converged strips.
  for (let pass = 0; pass < 48; pass++) {
    let worst = 0
    for (let i = 1; i < points.length; i++) {
      const p = points[i]!,
        q = points[i - 1]!,
        dx = p.x - q.x,
        dy = p.y - q.y,
        d = Math.hypot(dx, dy)
      if (d < 1e-9) throw Error('Collapsed dynamics segment')
      const error = d - lengths[i - 1]!
      worst = Math.max(worst, Math.abs(error))
      const k = ((i === 1 ? 1 : 0.5) * error) / d
      if (i > 1) {
        q.x += k * dx
        q.y += k * dy
      }
      p.x -= k * dx
      p.y -= k * dy
    }
    for (let i = 1; i < points.length; i++) exclude(points[i]!, r.collisions)
    if (worst < 0.0001 && !r.collisions.length) break
  }
  for (const [i, p] of points.entries()) {
    p.vx = (p.x - before[i]![0]) * hz
    p.vy = (p.y - before[i]![1]) * hz
    if (!i) continue
    const q = points[i - 1]!,
      a = c.rest[i - 1]!,
      b = c.rest[i]!
    const angle =
      Math.atan2(p.y - q.y, p.x - q.x) - Math.atan2(b[1] - a[1], b[0] - a[0])
    const delta = angle - p.angle
    p.angle += Math.atan2(Math.sin(delta), Math.cos(delta))
  }
}
function step(r: DynamicsRecipe, s: Checkpoint, warming = false) {
  r.chains.forEach((c, i) => chainStep(r, c, s.chains[i]!, s.frame, warming))
  r.water.forEach((w, j) => {
    const points = s.water[j]!,
      air = forceAt(r, s.frame - tick(w.lag))
    // Both shores stay fixed. Compute all velocities before advancing heights.
    for (let i = 1; i < points.length - 1; i++) {
      const p = points[i]!,
        lap = points[i - 1]!.y + points[i + 1]!.y - 2 * p.y
      const phase = (2 * Math.PI * i) / (points.length - 1) - (s.frame * 4) / hz
      let load = w.windage * (air.x * Math.sin(phase) + air.y)
      if (w.reflection) {
        // Superpose short traveling waves with a weaker cross swell.
        const { swell, phase: offset } = w.reflection
        const t = s.frame / hz
        const a = 1.18 * i - 4.8 * t + offset
        const b = 1.91 * i + 3.2 * t + 2.3 * offset
        load =
          w.windage * (air.x * Math.sin(a) + 0.45 * air.y * Math.cos(b)) +
          swell *
            (w.stiffness + w.speed ** 2) *
            (Math.sin(a) + 0.56 * Math.cos(b))
      }
      p.vy =
        p.vy * Math.exp(-w.damping / hz) +
        (lap * w.speed ** 2 - w.stiffness * p.y + load) / hz +
        (warming ? 0 : air.vy + air.vx * Math.sin(phase))
    }
    for (const p of points) p.y += p.vy / hz
  })
}
// Inclusive frames. Continuing chunks receive the state at first - 1.
export function simulate(
  r: DynamicsRecipe,
  first: number,
  last: number,
  prior?: Checkpoint,
) {
  if (
    !Number.isInteger(first) ||
    !Number.isInteger(last) ||
    first < 0 ||
    last < first ||
    last > tick(r.duration) ||
    (first > 0 &&
      prior?.frame !== first - 1 &&
      !r.resets.some((k) => tick(k.time) === first))
  )
    throw Error('Invalid simulation range or checkpoint')
  let s = prior ? structuredClone(prior) : initial(r, first)
  const samples: Sample[] = []
  let maxLengthError = 0,
    maxPinDrift = 0
  for (let frame = first; frame <= last; frame++) {
    const reset = r.resets.find((k) => tick(k.time) === frame)
    if (!frame || reset) {
      s = initial(r, frame)
      for (let j = 0; j < tick(reset?.warmup ?? r.warmup); j++) step(r, s, true)
    }
    s.frame = frame
    step(r, s)
    const values: number[] = []
    r.chains.forEach((c, i) => {
      const points = s.chains[i]!,
        root = points[0]!,
        pin = pinAt(c, frame / hz)
      maxPinDrift = Math.max(
        maxPinDrift,
        Math.hypot(root.x - pin[0], root.y - pin[1]),
      )
      c.targets.forEach((_, j) => {
        const a = points[j]!,
          b = points[j + 1]!,
          p = c.rest[j]!,
          q = c.rest[j + 1]!
        const length = Math.hypot(q[0] - p[0], q[1] - p[1])
        maxLengthError = Math.max(
          maxLengthError,
          Math.abs(Math.hypot(b.x - a.x, b.y - a.y) / length - 1),
        )
        for (const shape of r.collisions)
          if (
            Math.hypot(b.x - shape.center[0], b.y - shape.center[1]) <
            shape.radius - 1e-5
          )
            throw Error('Unresolved particle collision')
        values.push(a.x - p[0], p[1] - a.y, (b.angle * 180) / Math.PI)
      })
    })
    s.water.forEach((row, j) => {
      const reflection = r.water[j]!.reflection
      row.forEach((p, i) => {
        values.push(-p.y)
        if (!reflection) return
        // The slope moves the specular patch. Adjacent heights drive the
        // width and brightness, so a crest can form and then disappear.
        const left = row[i - 1],
          right = row[i + 1]
        const slope = left && right ? (right.y - left.y) * 0.5 : 0
        const facing = Math.tanh(slope * 0.84)
        const light = Math.exp(-0.85 * (slope - 0.72) ** 2)
        values.push(
          10 * facing,
          1 + reflection.spread * (light - 0.6),
          0.1 + 0.9 * light,
        )
      })
    })
    if (
      !(maxLengthError < 0.02 && maxPinDrift < 0.5) ||
      values.some((v) => !Number.isFinite(v) || Math.abs(v) > 1e6)
    )
      throw Error(
        'Dynamics diverged or exceeded constraint tolerance at tick ' + frame,
      )
    samples.push({ frame, values })
  }
  return { checkpoint: s, samples, maxLengthError, maxPinDrift }
}
