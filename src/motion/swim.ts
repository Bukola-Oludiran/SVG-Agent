import { DOMParser, type Element } from '@xmldom/xmldom'
import { z } from 'zod'
import { compileMotion, parseProject, sampleKeys } from './core'
import { compilePathRig } from './path-rig'
import type { StudioProject, PropertyTrack, Keyframe } from './types'

const id = z.string().regex(/^[a-zA-Z][\w-]{0,63}$/)
const number = z.number().finite()
const point = z.tuple([number, number])
type Point = z.infer<typeof point>
const joint = z
  .object({
    name: id,
    bone: id,
    guide: point.optional(),
    width: number.positive(),
    limit: number.positive().max(90),
  })
  .strict()
const mount = z
  .object({
    name: id,
    group: id,
    joint: id,
    point,
    level: z
      .object({ target: id, limit: number.nonnegative().max(90) })
      .strict()
      .optional(),
  })
  .strict()

// A reusable recipe refers to anatomical names, never SVG or skeleton IDs.
export const swimSchema = z
  .object({
    version: z.literal(1),
    body: z
      .object({
        root: id,
        origin: point,
        joints: z.array(joint).min(2).max(16),
        mounts: z.array(mount).max(64),
      })
      .strict(),
    recipe: z
      .object({
        period: number.min(0.5).max(30),
        amplitude: number.min(0).max(90),
        lag: number.min(0).max(1),
        curvature: number.positive().max(1),
        taper: z
          .array(z.object({ joint: id, gain: number.min(0).max(2) }).strict())
          .min(2)
          .max(16),
        travel: z
          .array(
            z
              .object({
                time: number.nonnegative(),
                x: number,
                y: number,
                bank: number.min(-90).max(90),
              })
              .strict(),
          )
          .min(2)
          .max(128),
      })
      .strict(),
    corrections: z
      .array(
        z
          .object({
            joint: id,
            time: number.positive(),
            radius: number.positive(),
            degrees: number.min(-45).max(45),
          })
          .strict(),
      )
      .max(64)
      .default([]),
  })
  .strict()
export type SwimPlan = z.infer<typeof swimSchema>
export const swimMode = z.enum(['bake', 'stroke', 'correct'])
export type SwimMode = z.infer<typeof swimMode>
const distance = (a: Point, b: Point) => Math.hypot(a[0] - b[0], a[1] - b[1])

// Arc-length lookup table on a Catmull–Rom spline through the rest controls.
export function spineSpline(points: Point[]) {
  if (points.length < 2) throw Error('Expected at least two spine controls')
  const samples = [{ at: 0, p: points[0]! }],
    knots = [0]
  let length = 0
  for (let j = 0; j < points.length - 1; j++) {
    const a = points[j - 1] ?? points[j]!,
      b = points[j]!,
      c = points[j + 1]!,
      d = points[j + 2] ?? c
    if (distance(b, c) < 1e-6) throw Error('Coincident spine controls')
    for (let k = 1; k <= 64; k++) {
      const t = k / 64
      const coord = (i: 0 | 1) =>
        0.5 *
        (2 * b[i] +
          (c[i] - a[i]) * t +
          (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t +
          (-a[i] + 3 * b[i] - 3 * c[i] + d[i]) * t * t * t)
      const p: Point = [coord(0), coord(1)]
      length += distance(samples.at(-1)!.p, p)
      samples.push({ at: length, p })
    }
    knots.push(length)
  }
  function at(s: number): Point {
    if (!Number.isFinite(s) || s < 0 || s > length) throw Error('Outside spine')
    if (!s) return [...points[0]!]
    const i = samples.findIndex((v) => v.at >= s)
    const a = samples[i - 1]!,
      b = samples[i]!,
      f = (s - a.at) / (b.at - a.at)
    return [a.p[0] + f * (b.p[0] - a.p[0]), a.p[1] + f * (b.p[1] - a.p[1])]
  }
  return { length, knots, at }
}

const round = (x: number) => Number(x.toFixed(9))
const clamp = (v: number, limit: number) => Math.min(limit, Math.max(-limit, v))
const unique = (values: string[]) => {
  if (new Set(values).size !== values.length)
    throw Error('Duplicate spine binding')
}
export function compileSwim(
  input: StudioProject,
  source: unknown,
  operation: SwimMode = 'bake',
) {
  const plan = swimSchema.parse(source),
    mode = swimMode.parse(operation)
  const { body, recipe: r, corrections } = plan
  const project = parseProject(input)
  if (project.asset.kind !== 'svg' || !project.asset.pathRig)
    throw Error('Expected a vector path rig')
  const model = compilePathRig(project.asset.pathRig),
    { rig } = model
  // Bone matrices, banking and level pivots must share one SVG pixel frame.
  const doc = new DOMParser({
    onError: (_level, message) => {
      throw Error(message)
    },
  }).parseFromString(project.asset.source, 'image/svg+xml')
  const groups = new Map<string, Element>()
  for (const el of Array.from(doc.getElementsByTagName('*'))) {
    const id = el.getAttribute('id')
    if (!id) continue
    if (groups.has(id)) throw Error('Duplicate artwork ' + id)
    groups.set(id, el)
  }
  const binding = (id: string, parent: Element, tag = 'g') => {
    const el = groups.get(id)
    if (
      !el ||
      el.localName !== tag ||
      el.parentNode !== parent ||
      el.hasAttribute('transform') ||
      /transform\s*:/.test(el.getAttribute('style') ?? '')
    )
      throw Error('Invalid ' + tag + ' binding ' + id)
    return el
  }
  const root = groups.get(body.root)
  if (
    !root ||
    root.parentNode !== doc.documentElement ||
    root.getAttribute('data-motion-units') !== 'document'
  )
    throw Error('Missing document travel root ' + body.root)
  binding(body.root, doc.documentElement!)
  for (const path of rig.paths) binding(path.id, root, 'path')
  for (const attachment of rig.attachments ?? []) binding(attachment.id, root)
  unique(body.joints.map((j) => j.name))
  unique(body.joints.map((j) => j.bone))
  unique(body.mounts.map((m) => m.name))
  unique([
    body.root,
    ...body.mounts.flatMap((m) => (m.level ? [m.level.target] : [])),
  ])
  unique(r.taper.map((t) => t.joint))
  if (r.taper.length !== body.joints.length) throw Error('Incomplete taper')
  const controls: Point[] = [],
    indexes: number[] = []
  const bones = body.joints.map((j, i) => {
    const b = rig.bones.find((b) => b.id === j.bone)
    if (!b || b.parent !== body.joints[i - 1]?.bone)
      throw Error('Invalid spine chain at ' + j.name)
    indexes.push(controls.length)
    controls.push(b.pivot)
    if (j.guide) controls.push(j.guide)
    return b
  })
  for (const [i, b] of bones.entries())
    if (i && distance(bones[i - 1]!.tip, b.pivot) > 0.001)
      throw Error('Disconnected joint ' + b.id)
  indexes.push(controls.length)
  controls.push(bones.at(-1)!.tip)
  const spline = spineSpline(controls)
  const sections = body.joints.map((j, i) => {
    const gain = r.taper.find((t) => t.joint === j.name)?.gain
    if (gain === undefined) throw Error('Missing taper for ' + j.name)
    const start = spline.knots[indexes[i]!]!,
      end = spline.knots[indexes[i + 1]!]!
    const mid = (start + end) / 2
    // Keep the inside offset regular (curvature * half-width < 1).
    const limit = Math.min(
      j.limit,
      (Math.min(r.curvature, 1.6 / j.width) * (end - start) * 180) / Math.PI,
    )
    return {
      ...j,
      limit,
      gain,
      point: spline.at(mid),
      phase: (r.lag * mid) / spline.length,
    }
  })
  const travel = r.travel,
    end = travel.at(-1)!.time
  if (
    travel[0]!.time !== 0 ||
    travel.some((k, i) => i && k.time <= travel[i - 1]!.time)
  )
    throw Error('Travel must start at zero and advance')
  const cycles = Math.round(end / r.period)
  if (cycles < 1 || cycles > 32 || Math.abs(end - cycles * r.period) > 1e-7)
    throw Error('Use 1–32 whole strokes in the travel interval')
  const count = cycles * 32,
    dt = r.period / 32
  for (const c of corrections) {
    if (
      !sections.some((j) => j.name === c.joint) ||
      c.time - c.radius < dt ||
      c.time + c.radius > end - dt ||
      c.radius < dt
    )
      throw Error('Correction must cover a key inside the performance')
  }
  const { tracks } = project.motion
  const changed: string[] = []
  const channel = (target: string, property: PropertyTrack['property']) =>
    tracks.find((t) => t.target === target && t.property === property)
  const write = (
    target: string,
    property: PropertyTrack['property'],
    keys: Keyframe[],
    origin?: Point,
  ) => {
    const id = 'swim:' + target + ':' + property
    const track: PropertyTrack = {
      id,
      target,
      property,
      keys,
      ...(origin
        ? {
            pivot: {
              kind: 'point',
              space: 'document',
              x: origin[0],
              y: origin[1],
            } as const,
          }
        : {}),
      repeat: false,
      steps: 0,
    }
    const old = channel(target, property)
    if (old && old.id !== id) throw Error('Track already owned by ' + old.id)
    if (JSON.stringify(old) === JSON.stringify(track)) return
    if (old) tracks[tracks.indexOf(old)] = track
    else tracks.push(track)
    changed.push(id)
  }
  if (mode === 'bake') {
    for (const key of ['x', 'y', 'bank'] as const)
      write(
        body.root,
        key === 'bank' ? 'rotation' : key,
        travel.map((k) => ({
          time: k.time,
          value: key === 'bank' ? -k.bank : k[key],
        })),
        key === 'bank' ? body.origin : undefined,
      )
    project.motion.previewDuration = end
  } else if (project.motion.previewDuration !== end)
    throw Error('Keep the approved duration')
  const bank = channel(body.root, 'rotation')
  if (
    !bank ||
    bank.delay ||
    bank.repeat ||
    bank.timeEase ||
    bank.steps ||
    bank.keys.some((k) => k.ease && k.ease !== 'linear') ||
    bank.keys.at(-1)!.time > end
  )
    throw Error('Expected a continuous linear banking track')
  if (mode === 'correct' && !corrections.length)
    throw Error('Supply a local correction')
  for (const j of sections) {
    const local = corrections.filter((c) => c.joint === j.name)
    if (mode === 'correct' && !local.length) continue
    let keys: Keyframe[]
    if (mode === 'correct') {
      const track = channel(j.bone, 'angle')
      if (
        !track ||
        track.delay ||
        track.repeat ||
        track.timeEase ||
        track.steps ||
        track.id !== 'swim:' + j.bone + ':angle' ||
        track.keys.length !== count + 1 ||
        track.keys.some((k, i) => Math.abs(k.time - i * dt) > 1e-7)
      )
        throw Error('Correction needs the original stroke timing')
      keys = structuredClone(track.keys)
    } else {
      const wave = (i: number) =>
        j.gain * r.amplitude * Math.sin(2 * Math.PI * (i / 32 - j.phase))
      const first = clamp(wave(0), j.limit)
      // Match one-sided velocities of the linear interpolant at every cycle boundary.
      const slope = clamp((wave(1) - wave(-1)) / 2, j.limit - Math.abs(first))
      keys = Array.from({ length: count + 1 }, (_, i) => {
        const k = i % 32
        const value =
          k === 0
            ? first
            : k === 1
              ? first + slope
              : k === 31
                ? first - slope
                : clamp(wave(k), j.limit)
        return { time: round(i * dt), value: round(value) }
      })
    }
    for (const c of local)
      for (const k of keys) {
        const u = Math.abs(k.time - c.time) / c.radius
        if (u < 1)
          k.value = round(
            k.value + (c.degrees * (1 + Math.cos(Math.PI * u))) / 2,
          )
      }
    if (keys.some((k) => Math.abs(k.value) > j.limit + 1e-7))
      throw Error('Angle or curvature limit at ' + j.name)
    write(j.bone, 'angle', keys)
  }
  const jointTracks = sections.map((j) => {
    const t = channel(j.bone, 'angle')
    if (
      !t ||
      t.repeat ||
      t.delay ||
      t.timeEase ||
      t.steps ||
      t.keys.some(
        (k) =>
          Math.abs(k.value) > j.limit + 1e-7 || (k.ease && k.ease !== 'linear'),
      )
    )
      throw Error('Unsupported angle channel ' + j.name)
    return t
  })
  const times = [
    ...new Set(
      [bank, ...jointTracks].flatMap((t) => t.keys.map((k) => k.time)),
    ),
  ].sort((a, b) => a - b)
  for (const m of body.mounts) {
    const i = sections.findIndex((j) => j.name === m.joint)
    if (
      i < 0 ||
      !rig.attachments?.some(
        (a) => a.id === m.group && a.bone === sections[i]!.bone,
      )
    )
      throw Error('Invalid mount ' + m.name)
    const level = m.level
    if (!level) continue
    binding(level.target, groups.get(m.group)!)
    if (
      mode === 'correct' &&
      !sections
        .slice(0, i + 1)
        .some((j) => corrections.some((c) => c.joint === j.name))
    )
      continue
    write(
      level.target,
      'rotation',
      times.map((time) => {
        const tilt =
          sampleKeys(bank.keys, time) -
          jointTracks
            .slice(0, i + 1)
            .reduce((n, t) => n + sampleKeys(t.keys, time), 0)
        return { time, value: round(clamp(tilt, level.limit) - tilt) }
      }),
      m.point,
    )
  }
  const result = parseProject(project)
  const motion = compileMotion(result.motion)
  for (const track of motion.tracks) {
    if (
      track.target === body.root &&
      !['x', 'y', 'rotation', 'opacity', 'visible'].includes(track.property)
    )
      throw Error('Use a rigid travel root')
    if (
      body.mounts.some((m) => m.level?.target === track.target) &&
      !['rotation', 'opacity', 'visible'].includes(track.property)
    )
      throw Error('Invalid stabilizer motion ' + track.target)
  }
  let minWidth = 1,
    maxWidth = 1
  for (const [i, t] of times.entries()) {
    for (const time of i ? [t, (t + times[i - 1]!) / 2] : [t]) {
      const pose = model.sample(
        motion.sample(time).filter((s) => s.property === 'angle'),
      )
      const problem = pose.diagnostics[0]
      if (problem)
        throw Error(problem.target + ' at ' + time + 's: ' + problem.message)
      minWidth = Math.min(minWidth, ...pose.widths)
      maxWidth = Math.max(maxWidth, ...pose.widths)
    }
  }
  return {
    project: result,
    report: {
      changed,
      sections,
      minWidth,
      maxWidth,
      cycles,
      duration: end,
      compatibility: 'Motion Studio v1 with path rig support',
    },
  }
}
