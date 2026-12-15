import { z } from 'zod'
import { project, type V3, type Lens } from '../film/projection'
import { orient, translate, rad } from '../spatial/geometry'
import { M, L, Q, Z, path, oval, group, hex, finite, type Drawing, type Point } from './art'
import type { Shape } from '../ir/types'

const degrees = finite.min(-180).max(180)
const arm = z.tuple([degrees, finite.min(-85).max(85), finite.min(0).max(150), degrees])
const leg = z.tuple([finite.min(-50).max(90), finite.min(-50).max(130), finite.min(0).max(155)])
export const anatomy = z
  .object({
    type: z.literal('Anatomy'),
    heads: finite.min(5).max(9).default(7.5),
    height: finite.min(0.1).max(8).default(1.78),
    shoulders: finite.min(0.9).max(3).default(1.76),
    hips: finite.min(0.6).max(2.3).default(1.25),
    build: finite.min(0.5).max(1.6).default(1),
    yaw: degrees.default(0),
    lean: finite.min(-60).max(60).default(0),
    twist: degrees.default(0),
    headTurn: degrees.default(0),
    distance: finite.min(3).max(100).default(14),
    leftArm: arm.default([14, 0, 9, 0]),
    rightArm: arm.default([14, 0, 9, 0]),
    leftLeg: leg.default([7, 0, 4]),
    rightLeg: leg.default([7, 0, 4]),
    mode: z.enum(['construction', 'skeleton', 'volumes', 'hidden']).default('construction'),
    ink: hex.default('#182b53'),
    guide: hex.default('#e75a3e'),
    massColor: hex.default('#e5eefe'),
  })
  .strict()
export type Landmark = { world: V3; point: Point; depth: number; scale: number }
export function camera(distance: number, focal: number): Lens {
  return { position: [0, 0, -distance], principal: [0, 0], near: 0.05, focal, yaw: 0, pitch: 0, roll: 0 }
}
// Local design space is y-up. The shared 3D camera takes screen-down coordinates.
export function landmark(lens: Lens, world: V3): Landmark {
  const { point, depth, scale } = project(lens, [world[0], -world[1], world[2]])
  return { world, point: [point[0], -point[1]], depth, scale }
}
export function tube(
  id: string,
  p: Point,
  q: Point,
  widths: number[],
  fill: string,
  stroke: string,
  line: number,
) {
  const [x, y] = p,
    dx = q[0] - x,
    dy = q[1] - y,
    len = Math.hypot(dx, dy)
  if (len < 1e-6) return oval(id, x, y, widths[0]!, widths[0]!, fill, stroke, line)
  const point = (t: number, w: number): Point => [x + t * dx - (dy * w) / len, y + t * dy + (dx * w) / len]
  const side = (i: number, sign: number) => point(i / (widths.length - 1), sign * widths[i]!)
  const cmds = [M(...side(0, 1))]
  for (const sign of [1, -1]) {
    const at = (j: number) => side(sign > 0 ? j : widths.length - 1 - j, sign)
    for (let j = 1; j < widths.length - 1; j++) {
      const a = at(j),
        b = at(j + 1)
      cmds.push(Q(...a, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2))
    }
    const end = widths.length - 1,
      t = sign > 0 ? 1 : 0,
      radius = widths[sign > 0 ? end : 0]!
    cmds.push(
      L(...at(end)),
      Q(...point(t + (sign * 1.4 * radius) / len, 0), ...side(sign > 0 ? end : 0, -sign)),
    )
  }
  return path(id, [...cmds, Z], fill, stroke, line)
}

export function mannequin(id: string, r: z.infer<typeof anatomy>): Drawing {
  const unit = r.height / r.heads,
    lens = camera(r.distance, r.distance * unit)
  const joints: Record<string, Landmark> = {}
  const masses: { depth: number; shape: Shape }[] = [],
    lines: Shape[] = [],
    dots: Shape[] = []
  const stroke = unit * 0.022
  const add = (depth: number, shape: Shape) => masses.push({ depth, shape })
  const joint = (name: string, world: V3) => {
    const j = (joints[name] = landmark(lens, world))
    dots.push(
      oval(id + '-pin-' + name, ...j.point, 0.048 * j.scale, 0.048 * j.scale, '#fff8dc', r.guide, stroke),
    )
    return j
  }
  const link = (name: string, a: Landmark, b: Landmark, radii?: number[]) => {
    lines.push(path(id + '-bone-' + name, [M(...a.point), L(...b.point)], 'none', r.guide, stroke * 0.87))
    if (!radii) return
    const widths = radii.map(
      (v, i) => v * r.build * (a.scale + ((b.scale - a.scale) * i) / (radii.length - 1)),
    )
    const mid = (a.depth + b.depth) / 2
    add(mid, tube(id + '-' + name, a.point, b.point, widths, r.massColor, r.ink, stroke))
  }
  const top = r.heads / 2,
    torso = r.heads * 0.28,
    legs = r.heads * 0.5 - 0.28
  const pelvis = joint('pelvis', [0, -0.04, 0])
  const up = (h: number) => translate(pelvis.world, orient([0, h, 0], 0, r.lean))
  const shoulder = joint('sternum', up(torso))
  const neck = joint('neck', up(top - 1.04)),
    head = joint('skull', up(top - 0.46))
  const rib = joint('ribcage', up(torso * 0.72))
  const volume = (name: string, j: Landmark, rx: number, ry: number, turn: number, tilt: number) => {
    const sx = rx * j.scale,
      sy = ry * j.scale
    const meridian = Math.sin(turn * rad) * sx
    const base = group(id + '-' + name, [
      oval(id + '-' + name + '-mass', 0, 0, sx, sy, r.massColor, r.ink, stroke),
      ...(r.mode === 'construction'
        ? [
            path(
              id + '-' + name + '-axis',
              [M(0, sy), Q(-meridian * 1.82, 0, 0, -sy)],
              'none',
              r.ink,
              stroke * 0.7,
            ),
            path(
              id + '-' + name + '-section',
              [M(-sx, 0), Q(0, -0.26 * sy, sx, 0)],
              'none',
              r.ink,
              stroke * 0.6,
            ),
          ]
        : []),
    ])
    base.transform = { translate: { x: j.point[0], y: j.point[1] }, rotate: tilt }
    add(j.depth, base)
  }
  link('waist', pelvis, rib, [0.43, 0.37, 0.46, 0.48])
  link('throat', shoulder, head, [0.21, 0.18, 0.18])
  link('spine', pelvis, neck)
  volume('chest', rib, r.shoulders * 0.417 * r.build, torso * 0.405, r.yaw + r.twist, r.lean)
  volume('basin', pelvis, r.hips * 0.556 * r.build, 0.435, r.yaw, 0)
  volume('cranium', head, 0.403, 0.5, r.yaw + r.twist + r.headTurn, r.lean)
  for (const s of [-1, 1] as const) {
    const side = s === 1 ? 'left' : 'right'
    const [spread, pitch, bend, swivel] = r[side === 'left' ? 'leftArm' : 'rightArm']
    const [stance, raise, fold] = r[side === 'left' ? 'leftLeg' : 'rightLeg']
    const upper = (dir: V3) => orient(dir, r.yaw + r.twist, r.lean)
    const shoulderEnd = joint(
      side + 'Shoulder',
      translate(shoulder.world, upper([(s * r.shoulders) / 2, 0, 0])),
    )
    link(side + 'Clavicle', shoulder, shoulderEnd, [0.16, 0.18, 0.21])
    // The elbow hinge rotates in a plane normal to the upper arm. Swivel selects that plane.
    const axis = orient([0, -Math.cos(pitch * rad), -Math.sin(pitch * rad)], 0, s * spread)
    const across = orient([s, 0, 0], 0, s * spread)
    const forward = orient([0, Math.sin(pitch * rad), -Math.cos(pitch * rad)], 0, s * spread)
    const lower = axis.map(
      (v, i) =>
        v * Math.cos(bend * rad) +
        (across[i]! * Math.sin(swivel * rad) + forward[i]! * Math.cos(swivel * rad)) * Math.sin(bend * rad),
    ) as V3
    const elbow = joint(side + 'Elbow', translate(shoulderEnd.world, upper(axis), r.heads * 0.18))
    const wrist = joint(side + 'Wrist', translate(elbow.world, upper(lower), r.heads * 0.151))
    link(side + 'UpperArm', shoulderEnd, elbow, [0.182, 0.234, 0.205, 0.154, 0.122])
    link(side + 'Forearm', elbow, wrist, [0.13, 0.182, 0.147, 0.103, 0.087])
    const hip = joint(side + 'Hip', translate(pelvis.world, orient([s * r.hips * 0.334, 0, 0], r.yaw, 0)))
    link(side + 'HipBar', pelvis, hip)
    const step = (start: Landmark, angle: number, length: number) =>
      translate(
        start.world,
        orient(orient([0, -Math.cos(angle * rad), -Math.sin(angle * rad)], 0, s * stance), r.yaw, 0),
        length,
      )
    const knee = joint(side + 'Knee', step(hip, raise, legs * 0.51))
    const ankle = joint(side + 'Ankle', step(knee, raise - fold, legs * 0.49))
    const foot = joint(side + 'Foot', translate(ankle.world, orient([s * 0.11, -0.137, -0.59], r.yaw, 0)))
    link(side + 'Thigh', hip, knee, [0.256, 0.315, 0.269, 0.198, 0.152])
    link(side + 'Calf', knee, ankle, [0.153, 0.223, 0.2, 0.108, 0.093])
    link(side + 'Shoe', ankle, foot, [0.112, 0.137, 0.103])
  }
  const ordered = masses.sort((a, b) => b.depth - a.depth).map((m) => m.shape)
  const parts: Shape[] = []
  if (r.mode !== 'hidden') {
    if (r.mode !== 'skeleton') parts.push(group(id + '-volumes', ordered))
    if (r.mode !== 'volumes') parts.push(group(id + '-guides', [...lines, ...dots]))
  }
  return { parts, controls: { joints, order: ordered.map((s) => s.id), headUnit: unit } }
}
