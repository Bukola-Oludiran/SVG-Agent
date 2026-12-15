import { z } from 'zod'
import { point3Schema, unproject, project, type V3, type Lens } from '../film/projection'
import { finite, pair, type Point } from './art'

const id = z.string().regex(/^[A-Za-z_][\w.-]{0,95}$/)
const size = finite.positive()
const digit = z
  .object({
    part: id,
    joints: z.tuple([point3Schema, point3Schema, point3Schema, point3Schema]),
    radius: size,
    contact: z
      .object({ side: z.enum(['front', 'back']), depth: finite })
      .strict()
      .optional(),
  })
  .strict()

// Digit order follows the edge of the palm, from index to little finger, then thumb.
// Each point is (drawing x, drawing y, depth relative to the picture plane).
export const gripStudy = z
  .object({
    version: z.literal(1),
    crop: z.tuple([finite, finite, size, size]),
    principal: pair,
    focal: size,
    prop: id,
    palm: z
      .object({
        wrist: z.tuple([point3Schema, point3Schema]),
        thickness: size,
        maxWristRatio: size.optional(),
      })
      .strict(),
    digits: z.array(digit).length(5),
  })
  .strict()
  .refine((s) => new Set([s.prop, ...s.digits.map((d) => d.part)]).size === 6, 'Choose distinct art IDs')

const delta = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const vec = (a: V3, b: V3) => {
  const v = delta(b, a),
    len = Math.hypot(...v)
  if (!len || !Number.isFinite(len)) throw Error('Invalid or coincident joints')
  return { len, axis: v.map((k) => k / len) }
}
const round = (n: number) => Number(n.toFixed(3))
const xy = ([x, y]: V3): Point => [x, y]
export function constructGrip(input: unknown) {
  const study = gripStudy.parse(input)
  const { focal, principal, digits, palm } = study
  const lens: Lens = { position: [0, 0, -focal], yaw: 0, roll: 0, pitch: 0, focal, principal, near: 0.01 }
  const world = (v: V3) => unproject(lens, xy(v), focal + v[2])
  const notes: string[] = []
  const [left, top, w, h] = study.crop
  function inside([x, y]: V3) {
    if (x < left || x >= left + w || y < top || y >= top + h) throw Error('Landmark outside grip crop')
  }
  const rim = [palm.wrist[0], ...digits.slice(0, 4).map((d) => d.joints[0]), palm.wrist[1]]
  rim.forEach(inside)
  const upper = rim.map(world)
  const lower = upper.map(([x, y, z]): V3 => [x, y, z + palm.thickness])
  const area =
    rim.reduce((sum, [x, y], i) => {
      const [u, v] = rim[(i + 1) % rim.length]!
      return sum + x * v - y * u
    }, 0) / 2
  if (Math.abs(area) < 1e-6) throw Error('Collapsed palm')
  const wrist = vec(upper[0]!, upper[5]!).len,
    span = vec(upper[1]!, upper[4]!).len
  const wristRatio = wrist / span
  if (palm.maxWristRatio !== undefined && wristRatio > palm.maxWristRatio)
    notes.push('Wrist exceeds the selected proportion of the knuckle span')
  // Parallel chains with the same projected length often read as repeated strips.
  for (let i = 1; i < 4; i++) {
    const prev = digits[i - 1]!.joints,
      cur = digits[i]!.joints
    const [ax, ay] = prev[0],
      [bx, by] = cur[0]
    if (
      cur
        .slice(1)
        .every(
          ([x, y], j) =>
            Math.hypot(x - bx - (prev[j + 1]![0] - ax), y - by - (prev[j + 1]![1] - ay)) <
            digits[i]!.radius * 0.45,
        )
    )
      notes.push(digits[i]!.part + ': nearly repeats the previous finger in projection')
  }
  const contacts = digits.filter((d) => d.contact)
  if (!contacts.some((d) => d.contact!.side === 'front') || !contacts.some((d) => d.contact!.side === 'back'))
    notes.push('No opposing contact across the prop')
  const fingers = digits.map(({ part, joints, radius, contact }) => {
    joints.forEach(inside)
    const points = joints.map(world)
    const segments = points.slice(1).map((p, i) => vec(points[i]!, p))
    const bends = segments.slice(1).map(({ axis }, i) => {
      const cosine = axis.reduce((v, x, j) => v + x * segments[i]!.axis[j]!, 0)
      return round((Math.acos(Math.max(-1, Math.min(1, cosine))) * 180) / Math.PI)
    })
    const lengths = segments.map((s) => round(s.len))
    const shortening = segments.map(({ axis }) => round(Math.hypot(axis[0]!, axis[1]!)))
    const tip = joints[3]
    let pad = null
    if (contact) {
      const distance = (contact.side === 'front' ? 1 : -1) * (contact.depth - tip[2])
      if (distance <= 0) notes.push(part + ': wrong side of surface')
      else if (distance >= radius) notes.push(part + ': pad floats off surface')
      else if (distance < radius * 0.5) notes.push(part + ': pad sinks past half its radius')
      const compression = (radius - distance) / radius
      // Cross-section of an authored spherical pad. This is a drawing cue, not measured force.
      const extent =
        (Math.sqrt(Math.max(0, radius * radius - distance * distance)) * focal) / (focal + contact.depth)
      world([tip[0], tip[1], contact.depth])
      pad = {
        side: contact.side,
        compression: round(compression),
        contactRadius: distance > 0 ? round(extent) : 0,
      }
    }
    return { part, points, lengths, bends, shortening, pad }
  })
  return {
    study,
    notes,
    fingers,
    palm: {
      upper,
      lower,
      wrist: round(wrist),
      wristRatio: round(wristRatio),
      span: round(span),
      area: round(Math.abs(area)),
    },
  }
}
export type Construction = ReturnType<typeof constructGrip>

// Orbit the authored guide around the plane origin while keeping the drawing camera fixed.
export function gripOverlay(result: Construction, yaw = 0) {
  if (!Number.isFinite(yaw)) throw Error('Invalid guide angle')
  const { study, palm, fingers } = result,
    { principal, focal } = study
  const lens: Lens = { position: [0, 0, -focal], yaw: 0, pitch: 0, roll: 0, near: 0.01, principal, focal }
  const t = (yaw * Math.PI) / 180
  const pos = ([x, y, z]: V3) =>
    project(lens, [Math.cos(t) * x + Math.sin(t) * z, y, Math.cos(t) * z - Math.sin(t) * x])
      .point.map(round)
      .join(' ')
  const line = (list: V3[]) => list.map(pos).join(' L')
  const base = study.crop[2] / 380
  const items: string[] = []
  const colors = ['#ffc152', '#76f5ff', '#ff8eac', '#c8fa92', '#d496ff']
  const screen = (p: V3, r: number, fill: string) => {
    const [x, y] = pos(p).split(' ')
    items.push(
      `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}" stroke="#131632" stroke-width="${base * 1.2}"/>`,
    )
  }
  for (const layer of [palm.lower, palm.upper])
    items.push(
      `<path d="M${line(layer)}Z" fill="#6de1f6" fill-opacity=".15" stroke="#6de1f6" stroke-width="${base * 1.5}"/>`,
    )
  palm.upper.forEach((p, i) =>
    items.push(`<path d="M${pos(p)}L${pos(palm.lower[i]!)}" stroke="#6de1f6" stroke-width="${base}"/>`),
  )
  for (const i of [4, 0, 1, 2, 3]) {
    const f = fingers[i]!,
      color = colors[i]!
    for (const [c, width] of [
      ['#10142d', 5],
      [color, 2.6],
    ] as const)
      items.push(
        `<path d="M${line(f.points)}" fill="none" stroke="${c}" stroke-width="${width * base}" stroke-linecap="round" stroke-linejoin="round" ${f.pad?.side === 'back' ? 'stroke-dasharray="' + base * 5 + ' ' + base * 3 + '"' : ''}/>`,
      )
    f.points.forEach((p, k) => screen(p, base * (k ? 3.7 : 5.2), color))
    if (f.pad && f.pad.contactRadius > 0) {
      const [x, y] = pos(f.points[3]!).split(' ')
      items.push(
        `<circle cx="${x}" cy="${y}" r="${f.pad.contactRadius}" fill="none" stroke="${color}" stroke-width="${base * 2}"/>`,
      )
    }
  }
  return items.join('')
}
