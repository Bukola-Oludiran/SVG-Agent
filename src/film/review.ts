import { z } from 'zod'
import { compileMotion } from '../motion/core'
import {
  summarizeEvidence,
  samePose,
  type PoseEvidence,
} from '../motion/agent-evidence'
import { contactGap } from '../motion/contact-evidence'
import { cameraAt, shotMotion, type FilmProject } from './core'
import { resolveCues } from './audio'

const id = z.string().trim().min(1).max(128)
const frame = z.number().int().min(0)
const n = z.number().finite()
const point = z.tuple([n, n])
const range = z
  .tuple([frame, frame])
  .refine(([a, b]) => a < b, 'Empty frame range')
const common = {
  id,
  target: id,
  threshold: n.nonnegative(),
  range: range.optional(),
}
const rule = z.union([
  z
    .object({
      ...common,
      kind: z.enum(['separation', 'attachment']),
      anchor: id,
      point,
      anchorPoint: point,
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('clipping'),
      margin: n.nonnegative().default(0),
    })
    .strict(),
  z
    .object({
      ...common,
      kind: z.literal('timing'),
      track: id,
      peak: z.enum(['min', 'max']),
      frame: frame.optional(),
      cue: id.optional(),
    })
    .strict()
    .refine(
      (r) => (r.frame === undefined) !== (r.cue === undefined),
      'Specify one frame or cue',
    ),
])
export const reviewSchema = z
  .object({
    version: z.literal(1),
    shot: id,
    checks: z.array(rule).min(1).max(64),
    exceptions: z
      .array(
        z
          .object({
            check: id,
            target: id,
            range,
            reason: z.string().trim().min(1).max(500),
          })
          .strict(),
      )
      .max(256)
      .default([]),
    protect: z.array(id).max(64).default([]),
    regions: z
      .array(z.tuple([frame, frame, frame.positive(), frame.positive()]))
      .max(32)
      .default([]),
    lockedFrames: z.array(frame).max(128).default([]),
    reviewFrames: z.array(frame).max(32).default([]),
    maxShiftPx: n.positive().max(64).default(32),
    maxShiftFrames: frame.max(12).default(6),
  })
  .strict()
export type Plan = z.infer<typeof reviewSchema>
export type Rule = Plan['checks'][number]
export type Box = { x: number; y: number; width: number; height: number }
export type NodePose = Box & {
  matrix: [number, number, number, number, number, number]
  visible: boolean
  documentUnits: boolean
}
export type Observation = { frame: number; nodes: Record<string, NodePose> }
export type Metric = {
  check: string
  frame: number
  value: number
  dx: number
  dy: number
  ambiguous?: boolean
  expected?: number
}
export type Change = {
  project: string
  track: string
  key: number
  field: 'value' | 'time'
  before: number
  after: number
}
export type Proposal = { edits: Change[]; reason: string }
export type Finding = {
  id: string
  check: string
  kind: Rule['kind']
  domain: 'timing' | 'framing' | 'geometry'
  targets: string[]
  range: [number, number]
  worstFrame: number
  measured: number
  threshold: number
  unit: 'frame' | 'px'
  confidence: 'high' | 'review'
  proposal: Proposal
  image: string
}
export function context(film: FilmProject, plan: Plan) {
  const index = film.shots.findIndex((s) => s.id === plan.shot)
  const shot = film.shots[index]
  if (!shot) throw Error('Unknown review shot')
  const start = film.shots
    .slice(0, index)
    .reduce((v, s) => v + s.durationFrames, 0)
  const project = film.projects[shot.project]!
  if (project.asset.kind !== 'svg') throw Error('Review requires an SVG shot')
  const count = shot.durationFrames
  const targets = new Set(plan.protect)
  if (new Set(plan.checks.map((c) => c.id)).size !== plan.checks.length)
    throw Error('Duplicate check ID')
  for (const c of plan.checks) {
    targets.add(c.target)
    if (c.range && c.range[1] > count) throw Error('Check exceeds shot')
    if ('anchor' in c) {
      if (c.target === c.anchor) throw Error('Use distinct landmarks')
      targets.add(c.anchor)
    }
    if (c.kind === 'timing') {
      if (
        !project.motion.tracks.some(
          (t) => t.target === c.target && t.id === c.track,
        )
      )
        throw Error('Missing timing track ' + c.track)
      const f = expectedFrame(film, c, start)
      if (f < (c.range?.[0] ?? 0) || f >= (c.range?.[1] ?? count))
        throw Error('Event outside check')
    }
  }
  for (const e of plan.exceptions)
    if (
      e.range[1] > count ||
      !plan.checks.some((c) => c.target === e.target && c.id === e.check)
    )
      throw Error('Exception outside its check or target')
  if ([...plan.lockedFrames, ...plan.reviewFrames].some((f) => f >= count))
    throw Error('Reference outside shot')
  if (
    plan.regions.some(
      ([x, y, w, h]) => x + w > film.width || y + h > film.height,
    )
  )
    throw Error('Protected region outside film')
  if (count > 7200 || count * targets.size > 250000)
    throw Error('Review a shorter shot or fewer targets')
  return { index, shot, start, project, count, targets: [...targets] }
}
type TimingRule = Extract<Rule, { kind: 'timing' }>
function expectedFrame(film: FilmProject, check: TimingRule, start: number) {
  if (check.frame !== undefined) return check.frame
  const cue =
    film.audio &&
    resolveCues(film, film.audio).cues.find((c) => c.id === check.cue)
  if (!cue) throw Error('Missing timing cue ' + check.cue)
  return cue.frame - start
}
export function position(node: NodePose, [x, y]: [number, number]) {
  const [a, b, c, d, e, f] = node.matrix
  return { x: x * a + y * c + e, y: x * b + y * d + f }
}
export function protectedPose(row: Observation, ids: string[]): PoseEvidence {
  return {
    time: row.frame,
    parts: Object.fromEntries(
      ids.map((id) => {
        const n = row.nodes[id]!
        return [
          id,
          [
            position(n, [0, 0]),
            position(n, [1, 0]),
            position(n, [0, 1]),
            { x: n.x, y: n.y },
            { x: n.width, y: n.height },
            { x: Number(n.visible), y: 0 },
          ],
        ]
      }),
    ),
    joints: {},
  }
}
export function locksMatch(a: Observation[], b: Observation[], ids: string[]) {
  return (
    a.length === b.length &&
    a.every((row, i) =>
      samePose(protectedPose(row, ids), protectedPose(b[i]!, ids)),
    )
  )
}
function landmark(row: Observation, c: Extract<Rule, { anchor: string }>) {
  return {
    part: position(row.nodes[c.target]!, c.point),
    anchor: position(row.nodes[c.anchor]!, c.anchorPoint),
  }
}
export function metrics(film: FilmProject, plan: Plan, rows: Observation[]) {
  const { shot, project, count, start } = context(film, plan)
  if (rows.length !== count || rows.some((r, i) => r.frame !== i))
    throw Error('Incomplete shot scan')
  const motion = compileMotion(shotMotion(project.motion, shot, film.fps))
  const results: Metric[] = []
  for (const c of plan.checks) {
    const [first, end] = c.range ?? [0, count]
    if (c.kind === 'timing') {
      const track = project.motion.tracks.find((t) => t.id === c.track)!
      const expected = expectedFrame(film, c, start)
      let best = -Infinity,
        peaks: number[] = []
      for (let f = first; f < end; f++) {
        const sample = motion
          .sample((f + shot.motionStartFrame) / film.fps)
          .find((s) => s.target === c.target && s.property === track.property)
        if (!sample || !Number.isFinite(sample.value))
          throw Error('No timing sample for ' + c.id)
        const v = sample.value * (c.peak === 'min' ? -1 : 1)
        if (v > best + 1e-8) {
          best = v
          peaks = [f]
        } else if (Math.abs(v - best) <= 1e-8) peaks.push(f)
      }
      const at = peaks.reduce((a, b) =>
        Math.abs(a - expected) <= Math.abs(b - expected) ? a : b,
      )
      results.push({
        check: c.id,
        frame: at,
        value: Math.abs(at - expected),
        expected,
        ambiguous: peaks.length > 1,
        dx: 0,
        dy: 0,
      })
      continue
    }
    for (let f = first; f < end; f++) {
      const row = rows[f]!,
        node = row.nodes[c.target]!
      if (c.kind === 'clipping') {
        const l = Math.max(0, c.margin - node.x),
          r = Math.max(0, node.x + node.width + c.margin - film.width)
        const t = Math.max(0, c.margin - node.y),
          b = Math.max(0, node.y + node.height + c.margin - film.height)
        results.push({
          check: c.id,
          frame: f,
          value: Math.max(l, r, t, b),
          dx: l - r,
          dy: t - b,
          ambiguous: (l > 0 && r > 0) || (t > 0 && b > 0) || !node.visible,
        })
      } else {
        const { part, anchor } = landmark(row, c)
        results.push({
          check: c.id,
          frame: f,
          value: contactGap(part, anchor),
          dx: anchor.x - part.x,
          dy: anchor.y - part.y,
          ambiguous: !node.visible || !row.nodes[c.anchor]!.visible,
        })
      }
    }
  }
  return results
}
export function summarize(plan: Plan, rows: Observation[], fps: number) {
  // The arc estimator is quadratic. Only its descriptive summary is subsampled.
  const step = Math.max(1, Math.ceil(rows.length / 96))
  const sample = rows
    .filter((r) => r.frame % step === 0 || r.frame === rows.length - 1)
    .map((row) => ({
      time: row.frame / fps,
      parts: Object.fromEntries(
        Object.entries(row.nodes).map(([id, n]) => [
          id,
          [{ x: n.x + n.width / 2, y: n.y + n.height / 2 }],
        ]),
      ),
      joints: {},
    }))
  // A released prop may travel freely. Measure every frame of each declared contact.
  const joints = plan.checks.flatMap((check) => {
    if (!('anchor' in check)) return []
    const range = check.range ?? [0, rows.length]
    const contact = rows.slice(...range).map((row) => ({
      time: row.frame / fps,
      parts: {},
      joints: { [check.id]: landmark(row, check) },
    }))
    const summary = summarizeEvidence(contact[0]!, contact.slice(1))
    return [{ ...summary.joints[0]!, range, checkedFrames: contact.length }]
  })
  return {
    sampleCount: sample.length,
    ...summarizeEvidence(sample[0]!, sample.slice(1)),
    joints,
  }
}
export function waived(plan: Plan, r: Metric) {
  const check = plan.checks.find((c) => c.id === r.check)!
  return plan.exceptions.find(
    (e) =>
      e.check === r.check &&
      e.target === check.target &&
      e.range[0] <= r.frame &&
      r.frame < e.range[1],
  )
}
export function violations(plan: Plan, measurements: Metric[]) {
  return measurements.filter(
    (m) =>
      m.value > plan.checks.find((c) => c.id === m.check)!.threshold + 1e-6,
  )
}

function propose(
  film: FilmProject,
  plan: Plan,
  check: Rule,
  m: Metric,
  node: NodePose,
): Proposal {
  const { shot, project } = context(film, plan)
  const manual = (reason: string) => ({ edits: [], reason })
  if (m.ambiguous || !node.visible)
    return manual('Resolve visibility, framing or an ambiguous peak by hand.')
  if (
    plan.protect.includes(check.target) ||
    plan.lockedFrames.includes(m.frame)
  )
    return manual('The target or the pose is locked.')
  if (film.shots.filter((s) => s.project === shot.project).length !== 1)
    return manual('Separate this shot from the shared project first.')
  if (shot.performance?.hold || project.motion.steps || node.documentUnits)
    return manual('Inspect the time mapping and document units.')
  const scale = cameraAt(shot, m.frame).scale
  const timing = check.kind === 'timing'
  if (
    timing
      ? m.value > plan.maxShiftFrames
      : Math.hypot(m.dx, m.dy) > plan.maxShiftPx
  )
    return manual('The correction exceeds the edit budget.')
  const edits: Change[] = []
  const channels: [string, number][] = timing
    ? [[check.track, 0]]
    : [
        ['x', m.dx / scale],
        ['y', -m.dy / scale],
      ]
  for (const [key, delta] of channels) {
    if (!timing && Math.abs(delta) < 1e-5) continue
    const track = project.motion.tracks.find(
      (t) =>
        t.target === check.target &&
        (timing ? t.id === key : t.property === key),
    )
    if (!track || track.delay || track.repeat || track.steps || track.timeEase)
      return manual('Use a direct, editable motion key.')
    const matches = track.keys
      .map((k, i) => ({ k, i }))
      .filter(
        ({ k }) =>
          Math.abs(k.time * film.fps - shot.motionStartFrame - m.frame) <
          (timing ? 0.500001 : 0.00001),
      )
    if (matches.length !== 1)
      return manual('The peak does not identify one editable key.')
    const index = matches[0]!.i
    const field = timing ? 'time' : 'value'
    const before = track.keys[index]![field]
    const after = timing
      ? before + (m.expected! - m.frame) / film.fps
      : before + delta
    // Frame arithmetic can put a nominally coincident key a few ULPs away.
    const epsilon = 1e-7 / film.fps
    if (
      timing &&
      (after < 0 ||
        after <= (track.keys[index - 1]?.time ?? -1) + epsilon ||
        after >= (track.keys[index + 1]?.time ?? Infinity) - epsilon)
    )
      return manual('Retiming would cross another key.')
    edits.push({
      project: shot.project,
      track: track.id,
      key: index,
      field,
      before,
      after,
    })
  }
  return edits.length
    ? {
        edits,
        reason: timing
          ? 'Move the extremum to the expected frame.'
          : 'Correct the measured displacement at the peak key.',
      }
    : manual('Inspect this pose by hand.')
}
export function findings(
  film: FilmProject,
  plan: Plan,
  rows: Observation[],
  measurements: Metric[],
) {
  const groups: Metric[][] = []
  for (const m of violations(plan, measurements)) {
    if (waived(plan, m)) continue
    const group = groups.at(-1),
      last = group?.at(-1)
    if (group && last?.check === m.check && m.frame === last.frame + 1)
      group.push(m)
    else groups.push([m])
  }
  return groups.map((group): Finding => {
    const m = group.reduce((a, b) => (a.value >= b.value ? a : b)),
      c = plan.checks.find((c) => c.id === m.check)!
    const targets = 'anchor' in c ? [c.target, c.anchor] : [c.target]
    const id = 'finding-' + (plan.checks.indexOf(c) + 1) + '-' + group[0]!.frame
    const proposal = propose(film, plan, c, m, rows[m.frame]!.nodes[c.target]!)
    return {
      id,
      check: c.id,
      kind: c.kind,
      domain:
        c.kind === 'timing'
          ? 'timing'
          : c.kind === 'clipping'
            ? 'framing'
            : 'geometry',
      targets,
      range: [group[0]!.frame, group.at(-1)!.frame + 1],
      worstFrame: m.frame,
      measured: m.value,
      threshold: c.threshold,
      unit: c.kind === 'timing' ? 'frame' : 'px',
      confidence: m.ambiguous ? 'review' : 'high',
      proposal,
      image: 'evidence/' + id + '.png',
    }
  })
}

import { visualBase } from './visual-review'
export const visualReviewSchema = visualBase.extend({
  mechanical: reviewSchema.optional(),
})
export type VisualReview = z.infer<typeof visualReviewSchema>
export { classify, scheduleReview, regressionReasons } from './visual-review'
