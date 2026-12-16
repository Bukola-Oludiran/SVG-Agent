import { z } from 'zod'
import { sampleKeys } from '../../motion/core'
import { easingNames } from '../../motion/schema'

const id = z.string().regex(/^[A-Za-z][A-Za-z0-9_-]{0,56}$/)
const v = z.number().finite().min(-100000).max(100000)
const at = z.number().int().min(0).max(1439)
const paint = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i)
const unit = z.number().finite().min(0).max(1)
const action = { id, until: at }
const jump = { ...action, off: at, land: at, on: id, paw: v, rise: v.min(10) }
const hold = z.object({ ...action, kind: z.literal('hold') }).strict()
const run = z
  .object({
    ...action,
    kind: z.literal('run'),
    x: v,
    strides: at.min(1).max(120),
  })
  .strict()
const leap = z
  .object({
    ...jump,
    kind: z.literal('leap'),
    launch: z.enum(['auto', 'edge', 'standing']).default('auto'),
    exit: z.enum(['stop', 'run']).default('stop'),
  })
  .strict()
const climb = z.object({ ...jump, kind: z.literal('climb') }).strict()
const surface = z
  .object({
    id,
    left: v,
    right: v,
    y: v,
    fill: paint.default('#25304e'),
    cap: paint.optional(),
  })
  .strict()
const lens = v.min(130)
const shot = z
  .object({
    id,
    frame: at,
    width: lens,
    endWidth: lens.optional(),
    lock: z.tuple([v, v]).optional(),
    endLock: z.tuple([v, v]).optional(),
    // Fractions of view width and height. The vertical offset is above the spine.
    lead: v.min(-0.35).max(0.35).default(0.115),
    lift: v.min(-0.35).max(0.35).default(0.085),
    smooth: at.max(24).default(5),
    showGap: z.boolean().default(true),
    deadband: unit.max(0.15).default(0.035),
  })
  .strict()
const keys = z
  .array(z.tuple([at, v]))
  .min(1)
  .max(1440)
const cue = z
  .object({
    frame: at,
    x: v,
    y: v,
    angle: v.default(0),
    scale: v.min(0.01).max(100).default(1),
    opacity: unit.default(1),
    ease: z.enum(easingNames).default('linear'),
  })
  .strict()
const path = z
  .object({
    id,
    layer: z.enum(['far', 'mid', 'back', 'front']).default('back'),
    origin: z
      .object({
        beat: id,
        at: z.enum(['off', 'land']),
        foot: z.enum(['fore', 'farFore', 'rear', 'farRear']).optional(),
      })
      .strict()
      .optional(),
    perch: z
      .object({
        point: z.tuple([v, v]),
        start: at,
        end: at,
        blend: at.max(60).default(0),
      })
      .strict()
      .optional(),
    keys: z.array(cue).min(1).max(1440),
  })
  .strict()
const delta = z.tuple([v.min(-32).max(32), v.min(-32).max(32)])
const accent = z
  .object({
    beat: id,
    at: z.enum(['land', 'off', 'until']),
    offset: z.number().int().min(-1440).max(1440).default(0),
    radius: at.min(1).max(96).default(1),
    roll: z
      .object({
        fore: v.optional(),
        farFore: v.optional(),
        rear: v.optional(),
        farRear: v.optional(),
      })
      .strict()
      .optional(),
    hip: delta.optional(),
    shoulder: delta.optional(),
    head: delta.optional(),
    fore: delta.optional(),
    farFore: delta.optional(),
    rear: delta.optional(),
    farRear: delta.optional(),
    arch: v.min(-15).max(15).optional(),
    pitch: v.min(-55).max(55).optional(),
  })
  .strict()
const repeat = z.object({ frame: at, head: id }).strict()
const body = z
  .object({
    scale: v.min(0.15).max(6).default(1),
    build: v.min(0.65).max(1.45).default(1),
    tail: v.min(0.15).max(1.6).default(1),
    head: v.min(0.65).max(1.5).default(1),
    coat: paint.default('#32405d'),
    shade: paint.default('#1f2945'),
    light: paint.default('#536687'),
    socks: paint.optional(),
    hindSockFraction: unit.optional(),
    tip: paint.optional(),
    bib: paint.optional(),
    ribbon: z
      .object({
        length: v.min(32).max(132).default(77),
        width: v.min(2).max(18).default(10),
        fill: paint,
        edge: paint,
      })
      .strict()
      .optional(),
    farSocks: paint.optional(),
    shadow: paint.default('#1b1232'),
  })
  .strict()
export const courseSchema = z
  .object({
    version: z.literal(1),
    id,
    title: z.string().max(180),
    width: z.number().int().min(240).max(4096).default(960),
    height: z.number().int().min(160).max(4096).default(540),
    fps: z.literal(24).default(24),
    background: paint.default('#ffdb99'),
    board: z.tuple([v, v, lens]).optional(),
    direction: z.union([z.literal(1), z.literal(-1)]).default(1),
    start: z.object({ on: id, x: v, preRoll: at.max(20).default(0) }).strict(),
    surfaces: z.array(surface).min(1).max(64),
    beats: z
      .array(z.discriminatedUnion('kind', [hold, run, leap, climb]))
      .min(1)
      .max(256),
    shots: z.array(shot).min(1).max(64),
    body: body.default({}),
    // Performance curves are offsets to the solved motion, in degrees.
    gaze: keys.optional(),
    tailLift: keys.optional(),
    curl: keys.optional(),
    accents: z.array(accent).max(256).default([]),
    faces: z.array(repeat).max(1440).default([]),
    props: z.array(path).max(96).default([]),
  })
  .strict()
// Editorial keys can stay on the film clock or travel with an action.
// Resolve a fresh copy before the numeric schema checks order and bounds.
const eventFrame = z.union([
  at,
  z
    .object({
      beat: id,
      at: z.enum(['off', 'land', 'until']),
      offset: z.number().int().min(-1440).max(1440).default(0),
    })
    .strict(),
])
const keyed = z
  .array(z.tuple([eventFrame, v]))
  .min(1)
  .max(1440)
  .optional()
const authored = courseSchema.extend({
  gaze: keyed,
  tailLift: keyed,
  curl: keyed,
  faces: z
    .array(repeat.extend({ frame: eventFrame }))
    .max(1440)
    .default([]),
  props: z
    .array(
      path.extend({
        keys: z
          .array(cue.extend({ frame: eventFrame }))
          .min(1)
          .max(1440),
      }),
    )
    .max(96)
    .default([]),
})
export type CourseInput = z.input<typeof authored>
function resolveTiming(input: unknown) {
  const a = authored.parse(input)
  const frame = (k: z.infer<typeof eventFrame>) => {
    if (typeof k === 'number') return k
    const b = a.beats.find((b) => b.id === k.beat)
    if (!b || (k.at !== 'until' && !('land' in b)))
      throw Error('No cue event ' + k.beat + '.' + k.at)
    return (k.at === 'until' ? b.until : 'land' in b ? b[k.at] : 0) + k.offset
  }
  const times = (ks: z.infer<typeof keyed>) =>
    ks?.map(([k, value]) => [frame(k), value])
  return courseSchema.parse({
    ...a,
    gaze: times(a.gaze),
    tailLift: times(a.tailLift),
    curl: times(a.curl),
    faces: a.faces.map((c) => ({ ...c, frame: frame(c.frame) })),
    props: a.props.map((prop) => ({
      ...prop,
      keys: prop.keys.map((c) => ({ ...c, frame: frame(c.frame) })),
    })),
  })
}
export type Course = z.infer<typeof courseSchema>
export type Surface = Course['surfaces'][number]
export type Beat = Course['beats'][number]
export type Jump = Extract<Beat, { kind: 'leap' | 'climb' }>
export type XY = [number, number]
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export function smooth(t: number) {
  const v = clamp(t)
  return v * v * (3 - 2 * v)
}
export const add = (a: XY, b: XY): XY => [a[0] + b[0], a[1] + b[1]]
export const lerp = (a: XY, b: XY, t: number): XY => [
  mix(a[0], b[0], t),
  mix(a[1], b[1], t),
]
export function channel(k: XY[] | undefined, f: number) {
  return k
    ? sampleKeys(
        k.map(([time, value]) => ({ time, value, ease: 'sine.inOut' })),
        f,
      )
    : 0
}
export function surfaceById(plan: Course, id: string) {
  const s = plan.surfaces.find((x) => x.id === id)
  if (!s) throw Error('Unknown support ' + id)
  return s
}
export function parseCourse(raw: unknown) {
  const p = resolveTiming(raw)
  const last = p.beats.at(-1)!.until
  function order(xs: number[], name: string) {
    if (xs.some((f, i) => f > last || f <= (xs[i - 1] ?? -1)))
      throw Error(name + ' frames must increase within 0..' + last)
  }
  for (const group of [p.beats, p.shots, p.surfaces, p.props]) {
    if (new Set(group.map((r) => r.id)).size !== group.length)
      throw Error('Duplicate course ID in ' + group[0]!.id + ' list')
  }
  for (const s of p.surfaces) {
    if (s.right <= s.left) throw Error('Empty support ' + s.id)
    for (const b of p.surfaces)
      if (s !== b && s.left < b.right && b.left < s.right)
        throw Error('Overlapping solid supports ' + s.id + ' and ' + b.id)
  }
  let s = surfaceById(p, p.start.on),
    x = p.start.x,
    time = 0
  if (p.start.preRoll && p.beats[0]!.kind !== 'run')
    throw Error('Use preRoll only on an opening run')
  for (const [index, b] of p.beats.entries()) {
    const fail = (m: string) => {
      throw Error(b.id + ' at ' + time + '..' + b.until + ' — ' + m)
    }
    const n = b.until - time
    if (n <= 0) fail('increase until')
    if (b.kind === 'run') {
      const step = (n + (index === 0 ? p.start.preRoll : 0)) / b.strides,
        speed = ((b.x - x) * p.direction) / n / p.body.scale
      if (step < 8 || step > 20) fail('allow 8..20 frames per stride')
      if (speed < 4 || speed > 23)
        fail('allow 4..23 body units/frame in direction of travel')
      x = b.x
    } else if (b.kind !== 'hold') {
      const to = surfaceById(p, b.on)
      if (b.off - time < 5 || b.off - time > 18)
        fail('allow 5..18 frames to gather and push before off')
      if (b.land - b.off < 6 || b.land - b.off > 48)
        fail('allow 6..48 frames in flight')
      if (b.kind === 'climb' && b.until - b.land < 14)
        fail('allow at least 14 frames for a climb')
      const running = b.kind === 'leap' && b.exit === 'run'
      if (running) {
        if (
          p.beats[index + 1]?.kind !== 'run' ||
          b.until - b.land < 5 ||
          b.until - b.land > 10
        )
          fail('use a run after a rolling landing with 5..10 recovery frames')
      } else if (b.until - b.land < 11)
        fail('allow at least 11 frames for recovery')
      const edge = p.direction === 1 ? to.left : to.right
      const inset = ((b.paw - edge) * p.direction) / p.body.scale
      if (
        b.kind === 'climb' &&
        (inset < 9 || inset > 22 || to.y >= s.y - 40 * p.body.scale)
      )
        fail(
          'climb needs an exposed face, a rise >40 and a paw 9..22 body units inside the edge',
        )
      if ((b.paw - x) * p.direction < 172 * p.body.scale)
        fail('increase travel to leave room for push and reach')
      if (b.kind === 'leap' && b.launch === 'edge') {
        const margin =
          (((p.direction === 1 ? s.right : s.left) - x) * p.direction) /
          p.body.scale
        if (
          p.beats[index - 1]?.kind !== 'run' ||
          margin < 60 ||
          margin > 108 ||
          (b.paw - x) * p.direction < 260 * p.body.scale
        )
          fail(
            'edge launch needs a running approach, 60..108 units before the edge, and at least 260 units to the landing pad',
          )
      }
      s = to
      x = b.paw + p.direction * p.body.scale * (running ? 49 : 62)
    }
    time = b.until
  }
  if (p.shots[0]!.frame !== 0) throw Error('Begin coverage at frame 0')
  order(
    p.shots.map((s) => s.frame),
    'Shot',
  )
  for (const [i, s] of p.shots.entries()) {
    if (!s.endLock) continue
    if (!s.lock || (p.shots[i + 1]?.frame ?? last + 1) - s.frame < 2)
      throw Error(
        s.id + ' needs a lock and at least two frames to pan to endLock',
      )
  }
  order(
    p.faces.map((s) => s.frame),
    'Face',
  )
  for (const k of ['gaze', 'curl', 'tailLift'] as const)
    order(
      (p[k] ?? []).map(([f]) => f),
      k,
    )
  const reserved = new Set([
    'head',
    'hip',
    'shoulder',
    'collar',
    'ribbon',
    'tail',
    'tailTip',
    'flank',
    'paw',
    'farPaw',
    'sky',
    'far',
    'mid',
    'back',
    'front',
    ...p.surfaces.map((s) => 'roof-' + s.id),
    ...p.faces.map((f) => f.head),
  ])
  for (const a of p.props) {
    if (reserved.has(a.id)) throw Error('Prop conflicts with art slot ' + a.id)
    if ((a.origin || a.perch) && (a.layer === 'mid' || a.layer === 'far'))
      throw Error('Use back or front for an attached prop: ' + a.id)
    if (a.origin && !p.beats.some((b) => b.id === a.origin!.beat && 'off' in b))
      throw Error('Unknown contact event on ' + a.id)
    if (
      a.perch &&
      (a.origin || a.perch.start > a.perch.end || a.perch.end > last)
    )
      throw Error(
        'A head perch needs an ordered interval within the course and world keys on ' +
          a.id,
      )
    order(
      a.keys.map((k) => k.frame),
      a.id,
    )
  }
  return p
}

// Keep the shot clock and every other authored key fixed. All derived motion,
// contact windows, parallax and camera keys get baked from the new plan.
export function retimeSource(raw: unknown, id: string, frame: number) {
  parseCourse(raw)
  // Validation above already resolved every event. Keep only the authored
  // fields in the saved revision, including omitted defaults and cue links.
  const p = structuredClone(raw) as CourseInput
  const b = p.beats.find((b) => b.id === id)
  if (!b || b.kind === 'run' || b.kind === 'hold')
    throw Error('Expected a leap or climb ID, got ' + id)
  b.land = frame
  parseCourse(p)
  return p
}
export function retimeLanding(raw: unknown, id: string, frame: number) {
  return parseCourse(retimeSource(raw, id, frame))
}
