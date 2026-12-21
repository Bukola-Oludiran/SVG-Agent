import { type ConstructionPlan, prepareDrawing } from './index'
import { type Camera, camera, viewSchema, type V, dot, add, mul, rad } from './space'

export function envelope(plan: ConstructionPlan) {
  const cloud: V[] = []
  const layers = Array.from(new Set([...(plan.layers ?? []), 'ink' as const]))
  prepareDrawing({ ...plan, camera: { ...plan.camera, projection: 'orthographic', span: 20 }, layers }, cloud)
  if (!cloud.length) throw Error('No world geometry to frame. Page coordinates already specify the crop.')
  return cloud
}
/** Fit all world points at the chosen orientation. For each axis the
 * intersection of admissible principal-ray positions gives the minimum
 * eye distance. A shifted frame gets asymmetric left and right constraints. */
export function fitView(cam: Camera, cloud: V[], margin = 0.1) {
  const b = 1 - margin
  if (margin < 0 || margin > 0.75 || !cloud.length || cam.view.shift.some((v) => Math.abs(v) >= b))
    throw Error('Check margin, principal point and world bounds')
  const projected = cloud.map((q): V => [dot(q, cam.right), dot(q, cam.up), dot(q, cam.toward)])
  const ext = (axis: 0 | 1 | 2) => {
    let min = Infinity,
      max = -Infinity
    for (const p of projected) {
      min = Math.min(min, p[axis])
      max = Math.max(max, p[axis])
    }
    return [min, max] as const
  }
  const z = ext(2),
    center = (z[0] + z[1]) / 2,
    spanZ = z[1] - z[0]
  let eye = z[1] + Math.max(0.003, spanZ * 0.001),
    span = 0.01
  const bounds = ([axis, shift]: [0 | 1, number]) => {
    const x = ext(axis)
    span = Math.max(span, (x[1] - x[0]) / b)
    const l = (b - shift) / cam.lens.focal,
      r = (b + shift) / cam.lens.focal
    let left = -Infinity,
      right = Infinity
    for (const p of projected) {
      left = Math.max(left, p[axis] + l * p[2])
      right = Math.min(right, p[axis] - r * p[2])
    }
    eye = Math.max(eye, (left - right) / (l + r))
    return () => (cam.ortho ? (x[0] + x[1]) / 2 + (shift * span) / 2 : (left - l * eye + right + r * eye) / 2)
  }
  const x = bounds([0, cam.view.shift[0]]),
    y = bounds([1, cam.view.shift[1]])
  const target = add(add(mul(cam.right, x()), cam.up, y()), cam.toward, center)
  if (cam.ortho) return viewSchema.parse({ ...cam.view, span, target, distance: Math.max(0.1, spanZ, span) })
  if (cam.curved) {
    const interval = (t: number) => {
      const u = dot(target, cam.right),
        v = dot(target, cam.up)
      for (const [a, b0, z] of projected) {
        const dx = a - u,
          dy = b0 - v,
          r = Math.hypot(dx, dy)
        const k = r < 1e-10 ? 0 : Math.atan2(r, t - z) / (cam.view.fov * rad * 0.5 * r)
        if (Math.abs(dx * k + cam.view.shift[0]) > b || Math.abs(dy * k + cam.view.shift[1]) > b) return false
      }
      return true
    }
    let lo = z[1] + 0.001,
      hi = Math.max(eye, lo + 0.2)
    for (let tries = 0; tries < 20 && !interval(hi); tries++) hi = lo + 2 * (hi - lo)
    for (let i = 0; i < 36; i++) {
      const q = (lo + hi) / 2
      if (interval(q)) hi = q
      else lo = q
    }
    eye = hi
  }
  return viewSchema.parse({ ...cam.view, target, distance: Math.max(0.1, eye - center) })
}
export function fitConstruction(plan: ConstructionPlan, margin = 0.1): ConstructionPlan {
  if (plan.sheet) throw Error('A sheet is already fitted. Use sheet.margin to change the framing.')
  return { ...plan, camera: fitView(camera(plan.camera), envelope(plan), margin) }
}
