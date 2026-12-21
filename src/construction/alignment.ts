import type { Part, StudyReport } from './board'
import {
  type V,
  type P,
  type Camera,
  camera,
  type View,
  distance2,
  add,
  mix,
  det,
  dot,
  sub,
  norm,
  cross,
  length,
  rad,
  clamp,
} from './space'

type Anchor = { world: V; page: P; depth: number }

/** Measured axes in positive-up page coordinates. Tilt ignores which side
 * was named first. A line aimed directly at the eye has no page angle. */
function axis(a: Anchor, b: Anchor, c: Camera, pixels: number) {
  const [x, y] = a.page,
    [u, v] = b.page,
    width = distance2(a.page, b.page)
  const d = sub(b.world, a.world),
    toEye = c.toEye(mix(a.world, b.world))
  const fraction = length(d) > 1e-9 ? clamp(length(cross(norm(d), norm(toEye)))) : 0
  const tilt = width < 1e-9 ? null : ((Math.atan2(v - y, u - x) / rad + 270) % 180) - 90
  return { px: (width * pixels) / 2, tilt, fraction }
}

/** Linear magnification of a tiny square parallel to the picture plane.
 * For the equidistant lens the local map is anisotropic. Report the side
 * length of an equal-area square using its two-dimensional Jacobian. */
function scaleAt(c: Camera, p: Anchor) {
  if (c.ortho) return 2 / c.view.span
  if (!c.curved) return c.lens.focal / p.depth
  const h = p.depth * 1e-5
  const tangent = (dir: V): P => {
    const a = c.plot(add(p.world, dir, -h)),
      b = c.plot(add(p.world, dir, h))
    return [(b[0] - a[0]) / (2 * h), (b[1] - a[1]) / (2 * h)]
  }
  return Math.sqrt(Math.abs(det([0, 0], tangent(c.right), tangent(c.up))))
}
function comparison(a: Anchor, b: Anchor, c: Camera) {
  const left = scaleAt(c, a),
    right = scaleAt(c, b)
  return {
    larger: Math.abs(left - right) < 1e-10 ? 'equal' : left > right ? 'left' : 'right',
    ratio: Math.max(left, right) / Math.min(left, right),
  }
}
export function observeAlignment(p: Part, full: boolean) {
  const c = p.cam,
    n = p.board.options.size
  const get = (id: string) => p.board.report.controls[p.owner]![id] as Anchor
  const pair = (l: string, r: string) => axis(get(l), get(r), c, n)
  const prefix = full ? 'head-' : ''
  const body = full
    ? {
        shoulders: pair('leftShoulder', 'rightShoulder'),
        hips: pair('leftHip', 'rightHip'),
        wristScale: comparison(get('leftWrist'), get('rightWrist'), c),
        ankleScale: comparison(get('leftAnkle'), get('rightAnkle'), c),
        leftSole: pair('leftHeel', 'leftBall'),
        rightSole: pair('rightHeel', 'rightBall'),
        arms: { left: pair('leftShoulder', 'leftElbow'), right: pair('rightShoulder', 'rightElbow') },
        thighs: { left: pair('leftHip', 'leftKnee'), right: pair('rightHip', 'rightKnee') },
      }
    : undefined
  const portrait = () => {
    const here = (s: string) => get(prefix + s)
    const attachment = p.board.attachments.get(p.owner)!.get(prefix + 'base')
    if (!attachment) return
    const d = norm(c.toEye(attachment.at))
    const x = dot(d, norm(attachment.vector([1, 0, 0]))),
      y = dot(d, norm(attachment.vector([0, 1, 0]))),
      z = dot(d, norm(attachment.vector([0, 0, 1])))
    const yaw = Math.atan2(x, z) / rad,
      pitch = Math.asin(clamp(y, -1, 1)) / rad
    const lid = (s: string) => axis(here(s + '-canthus'), here(s + '-outer-corner'), c, n)
    const left = lid('left'),
      right = lid('right'),
      max = Math.max(left.px, right.px)
    const widthRatio = max < 1e-6 ? null : Math.min(left.px, right.px) / max
    return {
      yaw,
      pitch,
      eyes: axis(here('left-eye'), here('right-eye'), c, n),
      left,
      right,
      widthRatio,
      eyeScale: comparison(here('left-eye'), here('right-eye'), c),
    }
  }
  const result = { projection: c.view.projection, body, face: portrait() }
  p.measure('alignment', result)
  return result
}
export type Alignment = ReturnType<typeof observeAlignment>

/** Move the eye backward while preserving the target plane exactly.
 * In pinhole view f/d is unchanged. No object, pose or principal point
 * is edited. A separately framed plane can instead use a new target. */
export function lengthenLens(view: View, factor = 1.7): View {
  if (view.projection !== 'perspective') throw Error('Use a perspective view to lengthen the lens')
  if (!Number.isFinite(factor) || factor <= 1) throw Error('Lens factor must exceed one')
  const distance = view.distance * factor
  const fov = (2 * Math.atan(Math.tan((view.fov * rad) / 2) / factor)) / rad
  if (distance > 10000 || fov < 2) throw Error('Lens factor outside the supported view range')
  return { ...view, distance, fov }
}

/** Reproject existing landmarks under a controlled lens change. This
 * deliberately leaves the pose, target plane and all contacts fixed.
 * Pupil area and hidden contours require rendering the second view. */
export function diagnoseProjection(report: StudyReport, size: number, factor = 2, subject?: string) {
  if (report.sheet) throw Error('Diagnose one camera at a time. Select a single view.')
  if (!Number.isFinite(factor) || factor <= 1) throw Error('Lens factor must exceed one')
  if (!Number.isFinite(size) || size <= 0) throw Error('Supply the page width in pixels')
  const original = camera(report.camera)
  const candidates = Object.entries(report.controls).filter(
    ([id, c]) => c.alignment && (!subject || subject === id),
  )
  if (!candidates.length)
    throw Error(
      subject ? 'Choose the ID of a head or figure' : 'Include a head or figure to inspect projection',
    )
  let longer: Camera | undefined, reason: string | undefined
  if (original.ortho)
    reason = 'Parallel projection keeps magnification constant. Inspect the turn and the pose.'
  else if (original.curved)
    reason =
      'An equidistant view changes local shape. Switch to perspective for a fixed-plane lens comparison.'
  else {
    try {
      longer = camera(lengthenLens(original.view, factor))
    } catch (error) {
      reason = error instanceof Error ? error.message : String(error)
    }
  }
  const subjects = candidates.map(([id, c]) => {
    const a = c.alignment as Alignment
    const measure = (cam: Camera) => {
      const at = (key: string): Anchor => {
        const { world } = c[key] as Anchor
        const { p: page, depth } = cam.project(world)
        return { world, page, depth }
      }
      const pair = (left: string, right: string) => axis(at(left), at(right), cam, size)
      const magnification = (left: string, right: string) => comparison(at(left), at(right), cam)
      const prefix = a.body ? 'head-' : ''
      const face = a.face
        ? {
            eyes: pair(prefix + 'left-eye', prefix + 'right-eye'),
            eyeScale: magnification(prefix + 'left-eye', prefix + 'right-eye'),
            leftLid: pair(prefix + 'left-canthus', prefix + 'left-outer-corner'),
            rightLid: pair(prefix + 'right-canthus', prefix + 'right-outer-corner'),
          }
        : undefined
      const body = a.body
        ? {
            shoulders: pair('leftShoulder', 'rightShoulder'),
            hips: pair('leftHip', 'rightHip'),
            wristScale: magnification('leftWrist', 'rightWrist'),
            ankleScale: magnification('leftAnkle', 'rightAnkle'),
          }
        : undefined
      return { face, body }
    }
    const current = measure(original)
    const test = longer ? measure(longer) : undefined
    const cues: { method: string; message: string }[] = []
    const add = (method: string, message: string) => cues.push({ method, message })
    if (current.body) {
      if (current.body.shoulders.fraction < 0.3)
        add(
          'counterpose',
          test?.body && test.body.shoulders.fraction < 0.3
            ? 'The shoulder axis still points toward the camera. For an open chest, turn the rib cage or orbit the view. Keep this overlap for a profile.'
            : 'The shoulders line up in this view. Check the chest and the arm crossing it.',
        )
      if (current.body.hips.fraction < 0.3)
        add(
          'counterpose',
          'The hip joints nearly line up. Check which thigh leads and keep the intended support foot fixed.',
        )
      for (const part of ['wrist', 'ankle'] as const) {
        const slot = part === 'wrist' ? 'wristScale' : 'ankleScale'
        const now = current.body[slot]
        if (now.ratio > 1.2)
          add(
            'cone',
            'The ' +
              now.larger +
              ' ' +
              part +
              ' is magnified more.' +
              (test?.body && test.body[slot].ratio < now.ratio
                ? ' A longer lens reduces this difference. Keep it if the limb reaches toward the viewer.'
                : ' Check the view before changing proportions.'),
          )
      }
    }
    if (current.face) {
      const { leftLid, rightLid } = current.face
      if (Math.min(leftLid.px, rightLid.px) < 0.5 * Math.max(leftLid.px, rightLid.px))
        add(
          'eyelids',
          'One eye opening projects to less than half the width of the other. Check the far lid against the face contour in the final view.',
        )
    }
    if (!cues.length)
      add(
        a.body ? 'counterpose' : 'portrait',
        'Inspect the silhouette, tilt and overlaps in ink. Landmark spacing alone cannot establish a convincing pose.',
      )
    return { id, current, test, cues }
  })
  return {
    size,
    original: original.view,
    trial: longer?.view,
    factor: longer ? factor : undefined,
    reason,
    subjects,
    note: 'Equal marks measure magnification at each depth. This comparison holds the pose fixed and omits occlusion. A profile or reach can justify a large difference.',
  }
}
export type ProjectionTest = ReturnType<typeof diagnoseProjection>

export function projectionRows(s: ProjectionTest['subjects'][number]) {
  const rows: [string, string, string?][] = []
  const one = (n: number) => n.toFixed(1)
  const scale = (n: number) => one((n - 1) * 100) + '%'
  const px = (n: number) => one(n) + ' px'
  const b = s.current.body,
    t = s.test?.body
  if (b)
    rows.push(
      ['Shoulder gap', px(b.shoulders.px), t && px(t.shoulders.px)],
      ['Hip gap', px(b.hips.px), t && px(t.hips.px)],
      ['Wrist difference', scale(b.wristScale.ratio), t && scale(t.wristScale.ratio)],
      ['Ankle difference', scale(b.ankleScale.ratio), t && scale(t.ankleScale.ratio)],
    )
  const f = s.current.face,
    g = s.test?.face
  if (f)
    rows.push(
      ['Eye gap', px(f.eyes.px), g && px(g.eyes.px)],
      ['Eye scale difference', scale(f.eyeScale.ratio), g && scale(g.eyeScale.ratio)],
    )
  return rows
}
export function describeProjection(p: ProjectionTest) {
  const lines = [
    'Projection at ' + p.size + ' px' + (p.trial ? ' · Same pose, camera distance ×' + p.factor : ''),
  ]
  if (p.reason) lines.push(p.reason)
  for (const s of p.subjects) {
    lines.push('', s.id)
    for (const [name, a, b] of projectionRows(s)) lines.push('  ' + name + '  ' + a + (b ? ' → ' + b : ''))
    for (const c of s.cues) lines.push('  ' + c.method + ' — ' + c.message)
  }
  lines.push('', p.note)
  return lines.join('\n')
}
