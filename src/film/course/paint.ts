import type { Brushes } from './brush'
import { limbRibbon } from '../../geometry/limb'
import { clamp, add, lerp, type XY, type Course } from './plan'
import { type Leg, type Pose } from './pose'
import { world } from './locomotion'

export const num = (v: number) => Number(v.toFixed(3))
export const pt = (p: XY) => p.map(num).join(' ')
const path = (d: string, c: string) => `<path fill="${c}" d="${d}"/>`
export const use = (id: string, at: XY = [0, 0], angle = 0, sx = 1, sy = sx) =>
  `<use href="#${id}" transform="translate(${pt(at)}) rotate(${num(angle)}) scale(${num(sx)} ${num(sy)})"/>`
const angle = (a: XY, b: XY) =>
  (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI
function band(joints: XY[], widths: number[], color: string, samples = 4) {
  const ring = limbRibbon(
    joints.map(([x, y]) => ({ x, y })),
    widths,
    { samples },
  )
  return path('M' + ring.map((a) => pt(a as XY)).join('L') + 'Z', color)
}
// Each taper ends in a true round joint, including at full flexion.
function muscle(points: XY[], widths: number[], color: string) {
  let d = ''
  for (const [i, a] of points.entries()) {
    const r = widths[i]! / 2,
      b = points[i + 1]
    d += `M${pt(add(a, [r, 0]))}a${num(r)} ${num(r)} 0 1 1 ${num(-2 * r)} 0a${num(r)} ${num(r)} 0 1 1 ${num(2 * r)} 0Z`
    if (!b) continue
    const theta = Math.atan2(b[1] - a[1], b[0] - a[0])
    const norm = (p: XY, w: number) =>
      pt(add(p, [-Math.sin(theta) * w, Math.cos(theta) * w]))
    const s = widths[i + 1]! / 2
    const mid = lerp(a, b, 0.48),
      m = (r + s) * 0.5
    d += `M${norm(a, -r)}Q${norm(mid, -m * 1.07)} ${norm(b, -s)}L${norm(b, s)}Q${norm(mid, m * 0.96)} ${norm(a, r)}Z`
  }
  return path(d, color)
}
function limb(slots: Set<string>, leg: Leg, id: string, body: Course['body']) {
  const { root, hinge, ankle, pad, front, far } = leg,
    w = body.build
  const c = far ? body.shade : body.coat
  const widths = front ? [23, 14, 9, 9] : [29, 18, 10, 9]
  const rad = (leg.angle * Math.PI) / 180
  const end = add(pad, [
    4.8 * Math.sin(rad) - 1.7 * Math.cos(rad),
    -4.8 * Math.cos(rad) - 1.7 * Math.sin(rad),
  ])
  const legPaint = muscle(
    [root, hinge, ankle, end],
    widths.map((v) => v * w),
    c,
  )
  const stocking = far ? (body.farSocks ?? body.socks) : body.socks
  // A marking that runs across the hock can make the whole metatarsal
  // read as a flat foot in profile. Let the artist stop it above the toes.
  const sock = !stocking
    ? ''
    : !front && body.hindSockFraction !== undefined
      ? body.hindSockFraction === 0
        ? ''
        : muscle(
            [lerp(end, ankle, body.hindSockFraction), end],
            [9 * w, 9 * w],
            stocking,
          )
      : muscle(
          [lerp(hinge, ankle, 0.76), ankle, end],
          [10 * w, 9 * w, 9 * w],
          stocking,
        )
  // The pad origin is the centre of the flat contact patch, not the wrist.
  const toe = `<g data-pad="${id}" transform="translate(${pt(pad)}) rotate(${num(leg.angle)}) scale(${num(w)})">
 ${path('M-5 0Q-10 -1 -7 -7Q-4 -12 1 -9Q10 -8 10 -3Q10 0 6 0Z', stocking ?? c)}
 ${far && body.socks && !body.farSocks ? path('M-5 0Q-10 -1 -7 -7Q-4 -12 1 -9Q10 -8 10 -3Q10 0 6 0Z', c).replace('<path', '<path opacity=".32"') : ''}${far && slots.has('farPaw') ? use('farPaw') : slots.has('paw') ? use('paw') : ''}</g>`
  return legPaint + sock + toe
}

function shadows(p: Course, row: Pose) {
  const ox = row.origin[0],
    oy = row.origin[1],
    size = p.body.scale
  const shapes: string[] = []
  for (const s of p.surfaces) {
    const h = clamp((s.y - oy) / size / 185)
    const r = (64 + 20 * h) * size
    const a = Math.max(ox - r, s.left),
      b = Math.min(ox + r, s.right)
    if (s.y < oy - 1 || h >= 1 || b - a < 2) continue
    shapes.push(
      `<ellipse cx="${num((a + b) / 2)}" cy="${s.y + 3 * size}" rx="${num((b - a) / 2)}" ry="${num(4.6 * size)}" opacity="${num((1 - h) * 0.49)}"/>`,
    )
  }
  for (const leg of Object.values(row.legs)) {
    if (!leg.support || leg.wall) continue
    const [x, y] = world(p, row.origin, leg.pad)
    shapes.push(
      `<ellipse cx="${num(x)}" cy="${num(y + size)}" rx="${num(size * 11)}" ry="${num(1.7 * size)}" opacity=".62"/>`,
    )
  }
  return `<g data-shadow="" fill="${p.body.shadow}">${shapes.join('')}</g>`
}

// One local coordinate frame per drawing. The mirrored transform includes all
// artwork, so no one has to mirror a gaze change, pad angle or flank by hand.
export function paintPose(
  p: Course,
  row: Pose,
  slots: Set<string>,
  brushes: Brushes = {},
) {
  const { hip: h, shoulder: s, head, arch, legs, tailPoints: t } = row
  const b = p.body,
    w = b.build
  const stamp = (
    id: string,
    ...args: Parameters<typeof use> extends [string, ...infer T] ? T : never
  ) => (slots.has(id) ? use(id, ...args) : '')
  const back = lerp(h, s, 0.5),
    rise = 20 * w + arch
  const torso = path(
    `M${pt(add(h, [-19 * w, 0]))}
 C${pt(add(h, [-18 * w, -22 * w]))} ${pt(add(h, [3, -rise]))} ${pt(add(back, [0, -rise]))}
 C${pt(add(s, [-12, -rise]))} ${pt(add(s, [18 * w, -22 * w]))} ${pt(add(s, [19 * w, -3]))}
 C${pt(add(s, [20 * w, 25 * w]))} ${pt(add(s, [-13, 20 * w]))} ${pt(add(back, [3, 15 * w - arch * 0.48]))}
 C${pt(add(h, [17, 13 * w - arch * 0.4]))} ${pt(add(h, [-19 * w, 29 * w]))} ${pt(add(h, [-19 * w, 0]))}Z`,
    b.coat,
  )
  const glint = path(
    `M${pt(add(h, [-17 * w, -5]))} Q${pt(add(h, [-13, -rise - 1]))} ${pt(add(back, [0, -rise + 1]))} L${pt(add(back, [14, -rise + 2]))} Q${pt(add(h, [0, -rise + 3]))} ${pt(add(h, [-17 * w, -5]))}Z`,
    b.light,
  )
  const tail =
    (brushes.tail
      ? brushes.tail(t)
      : band(
          t,
          t.map((_, i) => w * (13 - i * 0.53)),
          b.coat,
          3,
        ) +
        (b.tip
          ? band(t.slice(7), [9.6 * w, 9 * w, 8.5 * w, 8 * w], b.tip, 3)
          : '')) + stamp('tailTip', t[10]!, angle(t[9]!, t[10]!), w)
  const collar = lerp(s, head, 0.52)
  const neck = muscle([s, collar, head], [36 * w, 32 * w, 27 * b.head], b.coat)
  const chest = b.bib
    ? path(
        `M${pt(add(s, [9, 15 * w]))} Q${pt(add(s, [23, 10]))} ${pt(add(head, [4, 10]))} L${pt(add(head, [-16, 3]))} Q${pt(add(s, [18, -7]))} ${pt(add(s, [9, 15 * w]))}Z`,
        b.bib,
      )
    : ''
  const stripe = stamp(
    'flank',
    add(back, [0, -arch * 0.55]),
    angle(h, s),
    Math.hypot(h[0] - s[0], h[1] - s[1]) / 70,
    w,
  )
  const chain = stamp('collar', collar, angle(s, head), w)
  let silk = ''
  if (row.ribbon && b.ribbon) {
    const w = b.ribbon.width
    silk = brushes.ribbon
      ? brushes.ribbon(row.ribbon)
      : band(
          row.ribbon,
          [w, w * 1.3, w * 1.08, w * 1.16, w, w * 0.72, w * 0.26],
          b.ribbon.fill,
          6,
        ) +
        band(
          row.ribbon,
          [
            w * 0.45,
            w * 0.25,
            w * 0.13,
            w * 0.11,
            w * 0.14,
            w * 0.16,
            w * 0.13,
          ],
          b.ribbon.edge,
          6,
        )
  }
  const face = use(row.face, head, row.angle, b.head)
  const layers = [
    tail,
    limb(slots, legs.farRear, 'farRear', b),
    limb(slots, legs.farFore, 'farFore', b),
    torso,
    neck,
    limb(slots, legs.rear, 'rear', b),
    limb(slots, legs.fore, 'fore', b),
    chest,
    glint,
    stripe,
    stamp('hip', h, angle(h, legs.rear.hinge) - 90, w),
    stamp('shoulder', s, angle(s, legs.fore.hinge) - 90, w),
    silk,
    chain,
    face,
  ]
  return (
    shadows(p, row) +
    `<g data-animal="" transform="translate(${pt(row.origin)}) scale(${p.direction * b.scale} ${b.scale})">${layers.join('')}</g>`
  )
}
