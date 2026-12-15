import { compose, invert, rotateAround, translate } from '../coords/mat'
import {
  compileMotion,
  parseProject,
  sampleTrack,
  type PropertyTrack,
  type StudioProject,
} from '../motion/core'
import { solveTwoBone } from '../motion/ik'
import {
  svgAncestry,
  svgChainSpace,
  transformPoint,
  type Point,
} from '../motion/spaces'
import { compileDynamics, type DynamicsCache } from '../motion/dynamics/bake'
import {
  contactAt,
  distance,
  interpolate,
  intervalSchema,
  turn,
  type PoseInterval,
  type Spacing,
} from './interval'

type Miss = { frame: number; limb: string; error: number }
type Pose = { values: number[]; misses: Miss[] }
type Span = { signature: string; frames: Pose[] }
type Cache = { identity: string; spans: Span[]; secondary?: DynamicsCache }
type Options = {
  spacing?: Spacing
  straight?: boolean
  range?: [number, number]
  cache?: Cache
}
const blend = (a: number[], b: number[], t: number) =>
  a.map((v, i) => v + (b[i]! - v) * t)
const point = ([x, y]: Point) => ({ x, y })
const bodyMatrix = (p: PoseInterval, v: number[]) =>
  compose(translate(v[0]!, -v[1]!), rotateAround(v[2]!, point(p.pivot)))

function prepare(input: StudioProject, p: PoseInterval) {
  const project = parseProject(input)
  const asset = project.asset
  if (
    asset.kind !== 'svg' ||
    Math.abs(project.motion.previewDuration - p.keys.at(-1)!.frame / p.fps) >
      1e-7
  )
    throw Error('Open an SVG project with matching duration')
  const prefix = 'pose:' + p.id + ':'
  const prior = new Map(
    project.motion.tracks
      .filter((t) => t.id.startsWith(prefix))
      .map((t) => [t.id, t]),
  )
  project.motion.tracks = project.motion.tracks.filter((t) => !prior.has(t.id))
  const motion = compileMotion(project.motion),
    ancestry = svgAncestry(asset.source)
  const root = ancestry(p.body)
  const busy = new Set(
    motion.tracks
      .filter((t) => !['opacity', 'visible'].includes(t.property))
      .map((t) => t.target),
  )
  if (
    !root.at(-1)!.documentUnits ||
    root.some((l) => l.transform || busy.has(l.id))
  )
    throw Error('Use a free document-unit body in the composition plane')
  for (const { prop } of p.contacts)
    if (prop) {
      const path = ancestry(p.character.props[prop]!.target)
      if (path.some((n) => n.id === p.body || busy.has(n.id)))
        throw Error('Use an independent stationary prop for ' + prop)
    }
  const tracks: PropertyTrack[] = []
  const channel = (
    target: string,
    property: PropertyTrack['property'],
    pivot?: Point,
  ) => {
    const id = prefix + target + ':' + property
    if (
      tracks.some((t) => t.id === id) ||
      motion.tracks.some((t) => t.target === target && t.property === property)
    )
      throw Error('Conflicting channel ' + target + ' ' + property)
    tracks.push({
      id,
      target,
      property,
      steps: 0,
      keys: [],
      ...(pivot
        ? { pivot: { kind: 'point', space: 'document', ...point(pivot) } }
        : {}),
    })
  }
  channel(p.body, 'x')
  channel(p.body, 'y')
  channel(p.body, 'rotation', p.pivot)
  const limbs = Object.entries(p.character.limbs).map(([role, l]) => {
    const path = ancestry(l.upper)
    if (
      !path.slice(0, -1).some((n) => n.id === p.body) ||
      path.some((n) => busy.has(n.id))
    )
      throw Error(
        'Keep ' + role + ' under the body without competing transforms',
      )
    const { rest } = svgChainSpace(asset, motion, l.upper, l.lower)
    const local = (v: Point) => transformPoint(invert(rest), v)
    const chain = {
      ...l.chain,
      root: local(l.chain.root),
      joint: local(l.chain.joint),
      tip: local(l.chain.tip),
    }
    channel(l.upper, 'rotation', l.chain.root)
    channel(l.lower, 'rotation', l.chain.joint)
    return { role, chain, rest }
  })
  const continuous = tracks.length
  for (const swap of p.swaps)
    for (const id of swap.targets) {
      ancestry(id)
      channel(id, 'visible')
    }
  // Forward kinematics uses the player's rest pivots and parent transforms.
  function landmarks(v: number[]) {
    const body = bodyMatrix(p, v)
    const points = [transformPoint(body, p.pivot)]
    limbs.forEach(({ chain, rest }, i) => {
      const world = compose(body, rest)
      const upper = compose(
        world,
        rotateAround(v[3 + 2 * i]!, point(chain.root)),
      )
      const lower = compose(
        upper,
        rotateAround(v[4 + 2 * i]!, point(chain.joint)),
      )
      points.push(
        transformPoint(world, chain.root),
        transformPoint(upper, chain.joint),
        transformPoint(lower, chain.tip),
      )
    })
    return points
  }
  function solve(frame: number, pose: ReturnType<typeof interpolate>): Pose {
    const values = [pose.offset[0], -pose.offset[1], pose.angle],
      body = bodyMatrix(p, values),
      misses: Miss[] = []
    for (const { role, chain, rest } of limbs) {
      const world = compose(body, rest),
        goal = pose.goal(role)
      const ik = solveTwoBone(chain, transformPoint(invert(world), goal))
      values.push(ik.upper, ik.lower)
      const error = distance(transformPoint(world, ik.tip), goal)
      if (!Number.isFinite(error))
        throw Error('Non-finite pose at frame ' + frame)
      if (error > 1e-5) misses.push({ frame, limb: role, error })
    }
    return { values, misses }
  }
  function contacts(v: number[], frame: number) {
    const points = landmarks(v)
    return limbs.reduce((max, { role }, i) => {
      const target = contactAt(p, role, frame)
      return target ? Math.max(max, distance(points[3 + i * 3]!, target)) : max
    }, 0)
  }
  return {
    project,
    prior,
    tracks,
    continuous,
    limbs,
    landmarks,
    solve,
    contacts,
  }
}

function unwrap(values: number[][]) {
  for (let f = 1; f < values.length; f++) {
    const row = values[f]!,
      last = values[f - 1]!
    for (let j = 2; j < row.length; j++) row[j] = turn(last[j]!, row[j]!)
  }
}

// Keep a shared time grid across all channels. Test a proposed deletion by
// rebuilding the displayed joint positions, including all parent rotations.
function simplify(
  rows: number[][],
  locked: Set<number>,
  model: ReturnType<typeof prepare>,
  budget: number,
) {
  const reference = rows.map(model.landmarks)
  const keep = [...locked].sort((a, b) => a - b)
  const work = keep.slice(1).map((b, i) => [keep[i]!, b] as const)
  while (work.length) {
    const [a, b] = work.pop()!
    if (b - a < 2) continue
    let worst = budget,
      split = -1
    for (let f = a + 1; f < b; f++) {
      const pose = blend(rows[a]!, rows[b]!, (f - a) / (b - a))
      const points = model.landmarks(pose)
      const e = Math.max(
        ...points.map((pt, i) => distance(pt, reference[f]![i]!)),
      )
      if (e > worst) {
        worst = e
        split = f
      }
    }
    if (split !== -1) {
      keep.push(split)
      work.push([a, split], [split, b])
    }
  }
  return keep.sort((a, b) => a - b)
}

/** Keep exact end samples so adjacent spans share the same authored key. */
export function sampleSpan<T>(
  prior: { signature: string; frames: T[] } | undefined,
  signature: string,
  start: number,
  end: number,
  sample: (frame: number) => T,
) {
  if (prior?.signature === signature) return prior
  return {
    signature,
    frames: Array.from({ length: end - start + 1 }, (_, j) => sample(start + j)),
  }
}

export function inspectInterval(
  input: StudioProject,
  source: unknown,
  options: Options = {},
) {
  const plan = intervalSchema.parse(source)
  const p = { ...plan, spacing: options.spacing ?? plan.spacing }
  const { keys, fps } = p,
    end = keys.at(-1)!.frame
  const [start, finish] = options.range ?? [0, end]
  if (
    !Number.isInteger(start) ||
    !Number.isInteger(finish) ||
    start < 0 ||
    finish < start ||
    finish > end
  )
    throw Error('Invalid frame selection')
  const model = prepare(input, p)
  const { tracks, continuous, solve, project, prior, contacts } = model
  const identity = JSON.stringify([
    project.asset,
    p.character,
    p.body,
    p.pivot,
    p.contacts,
    p.spacing,
  ])
  const reuse = options.cache?.identity === identity ? options.cache : undefined
  const spans: Span[] = [],
    rebuilt: number[][] = [],
    dense: number[][] = [],
    linear: number[][] = [],
    failures: Miss[] = []
  const holds = new Set<number>(),
    locked = new Set(keys.map((k) => k.frame))
  for (let i = 0; i < keys.length - 1; i++) {
    const a = keys[i]!,
      b = keys[i + 1]!
    const signature = JSON.stringify([
      a,
      b,
      p.guides.filter((g) => g.frame > a.frame && g.frame < b.frame),
    ])
    const priorSpan = reuse?.spans[i]
    const span = sampleSpan(priorSpan, signature, a.frame, b.frame, (frame) =>
      solve(frame, interpolate(p, a, b, frame)),
    )
    if (span !== priorSpan) rebuilt.push([a.frame, b.frame])
    spans.push(span)
    const ends = [
      span.frames[0]!.values.slice(),
      span.frames.at(-1)!.values.slice(),
    ]
    unwrap(ends)
    if (a.hold) {
      locked.add(b.frame - 1)
      for (let f = a.frame; f < b.frame; f++) holds.add(f)
    }
    for (let j = i ? 1 : 0; j < span.frames.length; j++) {
      const f = a.frame + j,
        s = span.frames[j]!
      if (
        a.hold &&
        j < span.frames.length - 1 &&
        s.values.some((v, k) => Math.abs(v - ends[0]![k]!) > 1e-6)
      )
        throw Error('Contact changes a held pose at ' + f)
      dense.push(s.values.slice())
      linear.push(
        blend(
          ends[0]!,
          ends[1]!,
          a.hold && f < b.frame ? 0 : j / (b.frame - a.frame),
        ),
      )
      failures.push(...s.misses)
    }
  }
  unwrap(dense)
  unwrap(linear)
  const selected = options.straight ? linear : dense
  const partial = start !== 0 || finish !== end
  if (partial && prior.size && tracks.some((t) => !prior.has(t.id)))
    throw Error('Incompatible prior bake for this selection')
  const rows = selected.map((row, f) => {
    if (f >= start && f <= finish) return row.slice()
    locked.add(f)
    return tracks.slice(0, continuous).map((t, j) => {
      const existing = prior.get(t.id)
      return existing ? (sampleTrack(existing, f / fps) ?? 0) : linear[f]![j]!
    })
  })
  if (partial) unwrap(rows)
  locked.add(start)
  locked.add(finish)
  for (const { start, end } of p.contacts) {
    locked.add(start)
    locked.add(end)
  }
  const times = simplify(rows, locked, model, p.budget)
  tracks.slice(0, continuous).forEach((t, j) => {
    t.keys = times.map((f) => ({
      time: f / fps,
      value: rows[f]![j]! === 0 ? 0 : rows[f]![j]!,
      ...(holds.has(f) ? { ease: 'hold' as const } : {}),
    }))
  })
  for (const s of p.swaps)
    for (const target of s.targets) {
      const t = tracks.find(
        (t) => t.target === target && t.property === 'visible',
      )!
      const before = prior.get(t.id)
      const frames = new Set(s.keys.map((k) => k.frame))
      if (before && partial)
        for (let f = 0; f <= end; f++)
          if (f < start || f > finish) frames.add(f)
      frames.add(start)
      t.keys = [...frames]
        .sort((a, b) => a - b)
        .map((f) => ({
          time: f / fps,
          value:
            before && (f < start || f > finish)
              ? (sampleTrack(before, f / fps) ?? 0)
              : Number(
                  s.keys.filter((k) => k.frame <= f).at(-1)!.target === target,
                ),
        }))
    }
  project.motion.tracks.push(...tracks)
  const poses = rows.map((_, f) =>
    tracks.slice(0, continuous).map((t) => sampleTrack(t, f / fps)!),
  )
  let maxError = 0,
    maxLandmarkError = 0
  const corrected: number[] = [],
    errors: number[] = []
  poses.forEach((values, f) => {
    const actual = model.landmarks(values),
      original = model.landmarks(rows[f]!)
    maxLandmarkError = Math.max(
      maxLandmarkError,
      ...actual.map((pt, i) => distance(pt, original[i]!)),
    )
    const error = contacts(values, f)
    errors.push(error)
    if (f < start || f > finish) return
    maxError = Math.max(maxError, error)
    if (contacts(linear[f]!, f) > 1 && error <= 1) corrected.push(f)
  })
  const cache: Cache = { identity, spans }
  let result = parseProject(project)
  if (p.secondary) {
    const recipe = structuredClone(p.secondary.recipe)
    for (const b of p.secondary.bindings) {
      const c = recipe.chains.find((c) => c.targets[0] === b.target)!
      const index = model.limbs.findIndex((l) => l.role === b.limb)
      c.pins = poses.map((v, f) => ({
        time: f / fps,
        point: b.point
          ? transformPoint(bodyMatrix(p, v), b.point)
          : model.landmarks(v)[3 + 3 * index]!,
      }))
    }
    const secondary = compileDynamics(result, recipe, options.cache?.secondary)
    result = secondary.project
    cache.secondary = secondary.cache
  }
  compileMotion(result.motion)
  return {
    project: result,
    plan,
    cache,
    report: {
      rebuilt,
      failures,
      maxError,
      maxLandmarkError,
      corrected,
      errors,
      keys: times.length,
      frames: rows.length,
      range: [start, finish],
    },
  }
}
export function bakeInterval(
  input: StudioProject,
  source: unknown,
  options: Options = {},
) {
  const result = inspectInterval(input, source, options)
  const { range, failures, maxError } = result.report
  if (
    failures.some((f) => f.frame >= range[0]! && f.frame <= range[1]!) ||
    maxError > 1
  )
    throw Error(
      'Cannot accept unreachable targets or a contact error over 1 px',
    )
  return result
}
