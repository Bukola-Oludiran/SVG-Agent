import { z } from 'zod'
import { finite, hex, pair, unit, M, L, Q, Z, group, oval, path, type Point, type Drawing } from './art'
import { camera, landmark, type Landmark } from './mannequin'
import { orient, translate, rad } from '../spatial/geometry'
import type { V3 } from '../film/projection'
import type { Shape, Transform, PathCmd } from '../ir/types'
import { multiPolygonToRings, ringsToCommands, unionRings } from '../compile/booleans'

const names = ['index', 'middle', 'ring', 'little', 'thumb'] as const

const joints = z.tuple([finite.min(-16).max(90), finite.min(0).max(110), finite.min(0).max(78)])
export const hand = z
  .object({
    type: z.literal('Hand'),
    side: z.enum(['left', 'right']).default('right'),
    pose: z.enum(['open', 'relaxed', 'point', 'grip', 'touch-headphone', 'fist']).default('relaxed'),
    palmRotation: finite.min(-180).max(180).default(0),
    pitch: finite.min(-70).max(70).default(0),
    fingerSpread: unit.default(0.45),
    distance: finite.min(3).max(60).default(7),
    index: joints.optional(),
    middle: joints.optional(),
    ring: joints.optional(),
    little: joints.optional(),
    thumb: joints.optional(),
    skin: hex.default('#ffe0bf'),
    ink: hex.default('#542644'),
    shadow: hex.default('#ed896e'),
    nail: hex.default('#ffaf99'),
    target: pair.optional(),
    finger: z.enum(names).default('index'),
    prop: z.enum(['none', 'rail', 'headphone']).default('none'),
    anchor: z
      .string()
      .regex(/^[a-zA-Z][\w-]{0,54}$/)
      .optional(),
    size: finite.min(0.5).max(2).default(1),
    wristAngle: finite.min(-90).max(90).default(0),
    guides: z.enum(['on', 'off']).default('off'),
  })
  .strict()
type Hand = z.infer<typeof hand>
const curls: Record<Hand['pose'], number[]> = {
  open: [0, 0, 0, 0, 0.05],
  relaxed: [0.16, 0.26, 0.34, 0.44, 0.21],
  point: [0.04, 0.85, 0.94, 0.98, 0.72],
  grip: [0.9, 0.88, 0.87, 0.9, 0.85],
  fist: [1, 1, 1, 1, 1],
  'touch-headphone': [0.1, 0.24, 0.4, 0.54, 0.35],
}
const lengths = [
  [0.356, 0.232, 0.185],
  [0.39, 0.265, 0.197],
  [0.37, 0.239, 0.182],
  [0.295, 0.172, 0.157],
  [0.32, 0.258, 0.205],
]
const radii = [0.091, 0.097, 0.092, 0.078, 0.118]
const bases: V3[] = [
  [0.273, 0.055, 0],
  [0.082, 0.09, 0],
  [-0.109, 0.055, -0.01],
  [-0.275, -0.016, -0.044],
  [0.2, -0.48, -0.04],
]

// Sweep tapered capsules through projected joint centers, then union the
// segments so there are no seams through an extended finger.
function hull(points: Point[]) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  function half(input: Point[]) {
    const out: Point[] = []
    for (const p of input) {
      while (out.length >= 2) {
        const a = out.at(-2)!,
          b = out.at(-1)!
        if ((b[0] - a[0]) * (p[1] - a[1]) > (b[1] - a[1]) * (p[0] - a[0])) break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
function disk(p: Landmark, r: number): Point[] {
  return Array.from({ length: 24 }, (_, i) => [
    p.point[0] + r * p.scale * Math.cos((i * Math.PI) / 12),
    p.point[1] + r * p.scale * Math.sin((i * Math.PI) / 12),
  ])
}
function sweep(rings: Point[][]) {
  const strips = rings.slice(1).map((next, i) => hull([...rings[i]!, ...next]))
  return ringsToCommands(multiPolygonToRings(unionRings(strips)))
}
function facing(world: V3, yaw: number, pitch: number): V3 {
  const [x, y, z] = world
  return orient(
    [
      x,
      y * Math.cos(pitch * rad) - z * Math.sin(pitch * rad),
      y * Math.sin(pitch * rad) + z * Math.cos(pitch * rad),
    ],
    yaw,
    0,
  )
}
// In the palm's local (height, forward) plane each phalanx follows
// the forward tangent to the handle plus its padded radius.
const rail = { y: -0.088, z: -0.285, radius: 0.138 }
export function gripAngles(i: number) {
  let [, y, z] = bases[i]!,
    last = 0
  return lengths[i]!.map((length, j) => {
    const dy = rail.y - y,
      dz = z - rail.z
    const r = rail.radius + radii[i]! * [1, 0.93, 0.84][j]!
    let angle = Math.atan2(dz, dy) - Math.asin(r / Math.hypot(dy, dz))
    if (angle < 0) angle += 2 * Math.PI
    const delta = (angle - last) / rad
    if (!(delta >= 0 && delta <= [90, 110, 78][j]!)) throw Error('Grip exceeds joint limits')
    y += Math.cos(angle) * length
    z -= Math.sin(angle) * length
    last = angle
    return delta
  })
}
type Chain = { angle: number[]; nodes: Landmark[]; normal: V3 }
export function drawHand(id: string, r: Hand): Drawing {
  const sign = r.side === 'right' ? 1 : -1,
    front = facing([0, 0, -1], r.palmRotation, r.pitch)[2] < 0
  const lens = camera(r.distance, r.distance)
  const world = (p: V3) => facing([p[0] * sign, p[1], p[2]], r.palmRotation, r.pitch)
  const joint = (p: V3) => landmark(lens, world(p))
  const wrist = joint([0, -0.74, 0])
  const result: Record<string, Chain> = {}
  const layers: { depth: number; part: Shape }[] = []
  const add = (depth: number, part: Shape) => layers.push({ depth, part })
  const line = 0.013,
    k = r.ink,
    skin = r.skin
  const palmKey = id + '-palm'
  const baseNodes = bases.map(joint)
  const palm = hull([
    ...baseNodes.flatMap((p, i) => disk(p, radii[i]! * 0.99)),
    ...[-0.14, 0.14].flatMap((x) => disk(joint([x, -0.705, 0]), 0.104)),
    ...[-0.24, 0.24].flatMap((x) => disk(joint([x, -0.324, 0]), 0.13)),
  ])
  const commands = [M(...palm[0]!), ...palm.slice(1).map((p) => L(...p)), Z]
  const points = (x: number, y: number) => joint([x, y, -0.01]).point
  const outlines: number[][][] = [palm]
  const palmParts: Shape[] = [path(palmKey + '-surface', commands, skin)]
  const welded = r.prop !== 'rail' && r.pose !== 'fist' && r.pose !== 'grip'
  if (front) {
    palmParts.push(
      path(
        id + '-thenar',
        [
          M(...points(0.287, -0.155)),
          Q(...points(-0.021, -0.26), ...points(0.111, -0.627)),
          Q(...points(0.051, -0.312), ...points(0.287, -0.155)),
          Z,
        ],
        r.shadow,
      ),
    )
    palmParts.push(
      path(
        id + '-crease',
        [M(...points(0.187, -0.146)), Q(...points(-0.086, -0.229), ...points(-0.292, -0.137))],
        'none',
        r.shadow,
        0.012,
      ),
    )
  } else
    for (let i = 0; i < 4; i++) {
      const x = bases[i]![0]
      palmParts.push(
        path(
          id + '-tendon-' + i,
          [
            M(...points(x, -0.05)),
            Q(...points(x * 0.65, -0.31), ...points(x * 0.37, -0.64)),
            Q(...points(x * 0.74, -0.4), ...points(x, -0.05)),
            Z,
          ],
          r.shadow,
        ),
      )
    }
  add(r.distance, group(palmKey, palmParts))
  for (const [i, name] of names.entries()) {
    const key = id + '-' + name,
      thumb = i === 4
    const curl = curls[r.pose][i]!
    const baseSpread = [20, 5, -10, -30, 48][i]!
    const spread = thumb ? 28 + baseSpread * r.fingerSpread : baseSpread * r.fingerSpread * (1 - 0.9 * curl)
    const wraps =
      r.pose === 'grip' && r.prop === 'rail' && !thumb && !r[name] && (!r.target || r.finger !== name)
    const angles = wraps
      ? [0, ...gripAngles(i)]
      : [
          spread,
          ...(r[name] ?? (thumb ? [curl * 48, curl * 58, curl * 37] : [curl * 74, curl * 102, curl * 60])),
        ]
    function solve(angle: number[]): Chain {
      let p = bases[i]!,
        bend = 0,
        normal: V3 = [0, 0, 0]
      const nodes = [joint(p)]
      for (let j = 0; j < 3; j++) {
        // Opposition swings the thumb across the palm. Other fingers flex
        // toward the palm with independent MCP, PIP and DIP limits.
        bend += angle[j + 1]!
        const tilt = thumb
          ? (j === 0 ? angle[0]! : angle[0]! * 0.57) - bend * (j === 0 ? 0.62 : 1.05)
          : angle[0]!
        const flex = (thumb ? [angle[1]!, angle[2]! * 0.69, angle[3]! * 0.47][j]! : bend) * rad
        const direction = orient([0, Math.cos(flex), -Math.sin(flex)], 0, -tilt)
        p = translate(p, direction, lengths[i]![j]!)
        nodes.push(joint(p))
        normal = world(orient([0, Math.sin(flex), Math.cos(flex)], 0, -tilt))
      }
      return { nodes, angle: angle.slice(), normal }
    }
    if (r.target && name === r.finger) {
      const target = r.target
      const limits = thumb
        ? [
            [5, 78],
            [0, 75],
            [0, 82],
            [0, 67],
          ]
        : [
            [-34, 34],
            [-16, 90],
            [0, 110],
            [0, 78],
          ]
      const score = () => {
        const q = solve(angles).nodes[3]!.point
        return Math.hypot(target[0] - q[0], target[1] - q[1])
      }
      let error = score()
      for (let step = 16; step > 0.002; step /= 2) {
        for (let pass = 0; pass < 12; pass++) {
          let change = false
          for (let joint = 0; joint < 4; joint++) {
            const [min, max] = limits[joint]!,
              before = angles[joint]!
            let best = before
            for (const move of [step, -step]) {
              angles[joint] = Math.max(min!, Math.min(max!, before + move))
              const next = score()
              if (next < error) {
                error = next
                best = angles[joint]!
                change = true
              }
            }
            angles[joint] = best
          }
          if (!change) break
        }
      }
      if (error > 0.004) throw Error('Unreachable ' + name + ' contact. Projected error ' + error.toFixed(4))
    }
    const chain = (result[name] = solve(angles))
    const { nodes } = chain,
      root = nodes[0]!,
      tip = nodes[3]!,
      previous = nodes[2]!
    const radius = radii[i]!
    const bands = nodes.map((n, j) => disk(n, radius * [1, 0.93, 0.844, 0.708][j]!))
    if (wraps)
      add(r.distance + (front ? -0.08 : 0.08), path(key + '-bridge', sweep(bands.slice(0, 2)), skin, k, line))
    const shape = sweep(wraps ? bands.slice(1) : bands)
    const digit: Shape[] = [path(key + '-silhouette', shape, skin)]
    outlines.push(...bands.slice(1).map((b, j) => hull([...bands[j]!, ...b])))
    // Leave the base open where skin flows into the palm. Restore only
    // visible overlaps between fingers, including the thumb on a grasp.
    const edge: PathCmd[] = []
    let start = true
    for (const cmd of shape) {
      if (cmd.op === 'Z') continue
      const { x, y } = cmd.to
      if (
        (welded || thumb) &&
        Math.hypot(x - root.point[0], y - root.point[1]) < radius * root.scale * 1.08
      ) {
        start = true
        continue
      }
      edge.push(start ? M(x, y) : L(x, y))
      start = false
    }
    if (edge.length) digit.push(path(key + '-edge', edge, 'none', k, line))
    if (!wraps && !thumb && Math.abs(angles[1]!) < 48) {
      const a = nodes[0]!.point,
        b = nodes[1]!.point,
        c = nodes[2]!.point
      const side = sign * radius * 0.53
      digit.push(
        path(
          key + '-shade',
          [
            M(a[0] + side * 0.55, a[1]),
            Q(b[0] + side * 1.48, b[1], c[0] + side * 0.62, c[1]),
            Q(b[0] + side * 0.69, b[1], a[0] + side * 0.55, a[1]),
            Z,
          ],
          r.shadow,
        ),
      )
    }
    for (let j = 1; j <= 2; j++) {
      const pt = nodes[j]!,
        v = nodes[j - 1]!.point
      const theta = Math.atan2(pt.point[1] - v[1], pt.point[0] - v[0]) / rad - 90
      const crease = path(
        key + '-fold-' + j,
        [M(-0.67, 0), Q(0, -0.26, 0.67, 0), Q(0.15, 0.01, -0.67, 0), Z],
        r.shadow,
      )
      crease.transform = {
        translate: { x: pt.point[0], y: pt.point[1] },
        rotate: theta,
        scale: radius * pt.scale,
      }
      digit.push(crease)
    }
    const u = tip.point[0] - previous.point[0],
      v = tip.point[1] - previous.point[1],
      len = Math.hypot(u, v)
    if (chain.normal[2] < -0.05 && len > 0.025) {
      const s = radius * tip.scale
      const nail = group(key + '-nail', [
        path(
          key + '-polish',
          [
            M(-0.53, -0.72),
            Q(-0.62, 0.19, -0.43, 0.55),
            Q(0, 0.84, 0.43, 0.55),
            Q(0.62, 0.19, 0.53, -0.72),
            Q(0, -0.94, -0.53, -0.72),
            Z,
          ],
          r.nail,
          r.shadow,
          0.07,
        ),
        oval(key + '-shine', -0.26, 0.19, 0.085, 0.27, '#fff7e7'),
      ])
      nail.transform = {
        translate: { x: tip.point[0] - 0.29 * u, y: tip.point[1] - 0.29 * v },
        rotate: Math.atan2(v, u) / rad - 90,
        scale: { x: s, y: Math.min(s, len * 0.51) },
      }
      digit.push(nail)
    }
    const depth = nodes.slice(1).reduce((sum, p) => sum + p.depth, 0) / 3
    add(wraps ? r.distance + (front ? -0.42 : 0.42) + (depth - r.distance) * 0.08 : depth, group(key, digit))
  }
  let contact: Point | undefined
  if (r.prop === 'rail') {
    const a = joint([-0.875, rail.y, rail.z]),
      b = joint([0.875, rail.y, rail.z])
    const circles = (width: number) => [disk(a, width), disk(b, width)]
    add(
      (a.depth + b.depth) / 2,
      group(id + '-rail', [
        path(id + '-handle', sweep(circles(rail.radius)), '#233570', k, 0.019),
        path(id + '-inlay', sweep(circles(0.099)), '#1e91df'),
        path(id + '-gleam', sweep(circles(0.026)), '#9fffff'),
      ]),
    )
    contact = joint([0, rail.y, rail.z]).point
  }
  const pad = result[r.finger]!.nodes[3]!.point
  if (r.prop === 'headphone') {
    const anchor = r.target ?? pad
    const cx = anchor[0] + sign * 0.161,
      cy = anchor[1] - 0.235
    add(
      r.distance + 2,
      group(id + '-headphone', [
        oval(id + '-cup', cx, cy, 0.466, 0.466, '#283563', k, 0.025),
        oval(id + '-bezel', cx, cy, 0.389, 0.389, '#00bff3', '#fffae1', 0.034),
        oval(id + '-speaker', cx, cy, 0.334, 0.334, '#20254b'),
        oval(id + '-dial', cx, cy, 0.217, 0.217, '#ff7224', k, 0.017),
        oval(id + '-hub', cx, cy, 0.114, 0.114, '#fff1a2'),
      ]),
    )
    contact = anchor
  }
  const sorted = layers.sort((a, b) => b.depth - a.depth)
  const parts = sorted.map((l) => l.part)
  const boundary = ringsToCommands(multiPolygonToRings(unionRings(outlines)))
  // A single silhouette behind the skin keeps the ink continuous at the webs.
  parts.unshift(path(id + '-contour', boundary, 'none', k, line * 2))
  if (r.guides === 'on') {
    parts.push(
      group(
        id + '-guides',
        Object.entries(result).flatMap(([name, c]) =>
          c.nodes.map((j, i) =>
            oval(id + '-' + name + '-joint-' + i, ...j.point, 0.023, 0.023, '#27e9da', k, 0.007),
          ),
        ),
      ),
    )
  }
  return {
    parts,
    controls: {
      wrist,
      digits: result,
      order: sorted.map((l) => l.part.id),
      contact,
      pad,
      error: r.target ? Math.hypot(r.target[0] - pad[0], r.target[1] - pad[1]) : undefined,
    },
  }
}

export function wristBinding(r: Hand, joints: Record<string, Landmark>): Transform {
  const wrist = joints[r.side + 'Wrist']!,
    elbow = joints[r.side + 'Elbow']!
  const dx = wrist.point[0] - elbow.point[0],
    dy = wrist.point[1] - elbow.point[1]
  const angle = Math.atan2(dy, dx) / rad - 90 + r.wristAngle
  const scale = wrist.scale * 0.47 * r.size
  const local = landmark(camera(r.distance, r.distance), facing([0, -0.74, 0], r.palmRotation, r.pitch)).point
  const rotated = orient([local[0], local[1], 0], 0, angle)
  return {
    translate: { x: wrist.point[0] - rotated[0] * scale, y: wrist.point[1] - rotated[1] * scale },
    rotate: angle,
    scale,
  }
}
