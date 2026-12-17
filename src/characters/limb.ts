// Articulated limbs in drawing coordinates (y down). Depth is positive away
// from the viewer. Authored depth is explicit, never inferred from stretch.
import { z } from 'zod'
import { solveTwoBone } from '../motion/ik'
import type { Point } from '../motion/spaces'

const n = z.number().finite()
const point = z.tuple([n, n])
export const limbRig = z.object({
  socket: point,
  lengths: z.tuple([n.positive(), n.positive()]),
  bend: z.union([z.literal(-1), z.literal(1)]),
  camera: z.object({ center: point, focal: n.positive() }).strict().optional(),
  // Signed flexion in the drawing plane, relative to a straight limb.
  limits: point.refine(([lo, hi]) => lo >= -180 && lo <= hi && hi <= 180,
    'Expected ordered angles from -180 to 180 degrees').optional(),
  tolerance: n.nonnegative().default(0.5),
}).strict().refine(r => !r.limits ||
  (r.bend === 1 ? r.limits[1] >= 0 : r.limits[0] <= 0), 'Limits exclude the bend side')
const request = z.object({
  frame: n.int().nonnegative(),
  torso: z.object({ pivot: point, shift: point, rotation: n }).strict(),
  goal: point,
  // Joint and tip z, relative to the plane of the torso.
  depth: point.default([0, 0]),
}).strict()
const marks = z.object({
  shoulder: point, elbow: point, wrist: point,
  // Independent registration marks on the adjacent drawings.
  lowerStart: point, handSocket: point,
}).strict()
export const limbSample = request.extend({ marks })
export type LimbRig = z.input<typeof limbRig>
export type LimbRequest = z.input<typeof request>
export type LimbSample = z.input<typeof limbSample>
type Rig = z.output<typeof limbRig>
type Request = z.output<typeof request>
const rad = Math.PI / 180
const dist = ([x, y]: Point, [a, b]: Point) => Math.hypot(x - a, y - b)
function socket(rig: Rig, { torso }: Request): Point {
  const { pivot: [x, y], shift, rotation } = torso
  const a = rig.socket[0] - x, b = rig.socket[1] - y
  const c = Math.cos(rotation * rad), s = Math.sin(rotation * rad)
  return [x + shift[0] + c * a - s * b, y + shift[1] + s * a + c * b]
}
function plane(rig: Rig, p: Point, z: number, project = false): Point {
  if (!rig.camera) return p
  const { center: [x, y], focal } = rig.camera
  const scale = 1 + z / focal
  if (scale <= 0) throw Error('Limb crosses the camera plane')
  const k = project ? 1 / scale : scale
  return [x + (p[0] - x) * k, y + (p[1] - y) * k]
}
function span(length: number, dz: number) {
  if (Math.abs(dz) >= length) throw Error('Depth collapses the limb. Draw a new view.')
  return Math.sqrt(length ** 2 - dz ** 2)
}

// Intersect the two bone spheres with the elbow depth plane. Solve the
// remaining circles in camera space, then project both endpoints back.
export function solveLimb(input: LimbRig, pose: LimbRequest) {
  const rig = limbRig.parse(input), q = request.parse(pose)
  const [z, w] = q.depth
  const shoulder = socket(rig, q)
  const a = span(rig.lengths[0], z), b = span(rig.lengths[1], w - z)
  const result = solveTwoBone({
    root: shoulder,
    joint: [shoulder[0] + a, shoulder[1]],
    tip: [shoulder[0] + a + b, shoulder[1]],
    bend: rig.bend, lowerLimits: rig.limits,
  }, plane(rig, q.goal, w))
  const elbow = plane(rig, result.joint, z, true)
  const wrist = plane(rig, result.tip, w, true)
  const error = dist(wrist, q.goal)
  return { shoulder, elbow, wrist, error, reachable: error <= rig.tolerance }
}

// Independent of solveLimb. Feed actual landmarks, including the separate
// socket on each drawing, to audit either hand-drawn or solved frames.
export function inspectLimb(input: LimbRig, samples: LimbSample[]) {
  const rig = limbRig.parse(input)
  const issues: { frame: number; kind: string; error: number }[] = []
  let last = -1
  const rows = z.array(limbSample).min(1).parse(samples).map(q => {
    const { frame, depth: [z, w], marks: m } = q
    if (last >= 0 && frame !== last + 1) throw Error('Inspect consecutive frames')
    last = frame
    const check = (kind: string, error: number) => {
      if (error > rig.tolerance) issues.push({ frame, kind, error })
    }
    const a = m.shoulder, b = plane(rig, m.elbow, z), c = plane(rig, m.wrist, w)
    const upper = Math.hypot(dist(a, b), z)
    const lower = Math.hypot(dist(b, c), w - z)
    const dx = b[0] - a[0], dy = b[1] - a[1], ex = c[0] - b[0], ey = c[1] - b[1]
    const angle = Math.atan2(dx * ey - dy * ex, dx * ex + dy * ey) / rad
    if (Math.min(dist(a, b), dist(b, c)) < 1e-7) {
      issues.push({ frame, kind: 'collapsed-view', error: 0 })
    } else if (rig.bend * angle < -1e-5) {
      issues.push({ frame, kind: 'bend-flip', error: Math.abs(angle) })
    }
    if (rig.limits) {
      const miss = Math.max(rig.limits[0] - angle, angle - rig.limits[1])
      if (miss > 1e-5) issues.push({ frame, kind: 'joint-limit', error: miss })
    }
    check('shoulder-gap', dist(a, socket(rig, q)))
    check('elbow-gap', dist(m.elbow, m.lowerStart))
    check('wrist-gap', dist(m.wrist, m.handSocket))
    check('upper-length', Math.abs(upper - rig.lengths[0]))
    check('lower-length', Math.abs(lower - rig.lengths[1]))
    check('missed-goal', dist(q.goal, m.handSocket))
    return { frame, upper, lower, angle, projectedLower: dist(m.elbow, m.wrist) }
  })
  return { ok: issues.length === 0, issues, rows }
}
