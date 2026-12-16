import { z } from 'zod'
import type { Element } from '@xmldom/xmldom'
import { inspectSvg } from '../project/artwork'
import { compileMotion, type StudioProject } from '../motion/core'
import { invert, mul } from '../coords/mat'
import { svgTargetSpace, transformPoint, type Point } from '../motion/spaces'
import { parseFilm, type FilmShot } from '../film/core'
import { fingerprint } from '../film/continuity/schema'
import { reachRig } from '../motion/reach-path'

const number = z.number().finite().min(-100000).max(100000)
const point = z.tuple([number, number]),
  pair = z.tuple([point, point])
const id = z.string().regex(/^[A-Za-z_][\w.-]{0,99}$/)
const color = z.string().regex(/^#[a-f\d]{6}$/i)
const path = z
  .string()
  .min(2)
  .max(4096)
  .regex(/^[MmLlHhVvCcSsQqTtAaZz0-9eE.+, \-]+$/)
const width = number.positive().max(64)
const label = z.string().trim().min(1).max(128)
const frame = z.number().int().nonnegative()
const strip = z
  .object({
    name: label,
    front: id,
    under: id,
    from: point,
    to: point,
    count: frame.min(3).max(65),
    minimum: frame.min(1),
    middle: frame.min(1).default(1),
    ends: frame.min(1).default(1),
  })
  .strict()
  .refine(
    (s) =>
      s.minimum <= s.count &&
      s.middle <= s.count &&
      s.ends <= Math.floor(s.count / 2) &&
      s.front !== s.under &&
      s.from.some((v, i) => v !== s.to[i]),
    'Invalid joint strip',
  )
const replacement = z.object({ frame, top: pair, controls: pair }).strict()
const neck = z
  .object({
    target: id,
    jaw: id,
    collar: id,
    top: pair,
    base: pair,
    tip: point,
    skin: color,
    shadow: color,
    ink: color,
    width,
    pinch: number,
    shade: z.number().min(0.15).max(0.94),
    drop: number,
    replacements: z.array(replacement).max(120).default([]),
  })
  .strict()
const arm = z
  .object({
    upper: id,
    upperPath: id,
    forearm: id,
    cuff: id,
    hand: id,
    palmPath: id,
    seat: id,
    seatParent: id.optional(),
    seatPath: path,
    elbow: z.object({ target: id, rx: width, ry: width }).strict().optional(),
    lower: z.object({ target: id, d: path }).strict().optional(),
    sleeve: path,
    outline: path,
    replace: path,
    extension: path,
    bridge: path.optional(),
    dorsal: z
      .object({
        contour: path,
        index: id,
        tip: path,
        thumb: path,
        seams: id,
        folds: path,
        shade: path,
        tone: color,
      })
      .strict()
      .optional(),
    crease: z.object({ target: id, d: path }).strict().optional(),
    cloth: color,
    skin: color,
    ink: color,
    width,
    // Two independent cross sections of the original palm.
    breadth: pair,
    depth: pair,
    thumb: id,
    reach: reachRig.optional(),
  })
  .strict()
const job = z
  .object({
    shot: label,
    neck: neck.optional(),
    arm: arm.optional(),
    strips: z.array(strip).min(1).max(24),
  })
  .strict()
  .refine((v) => v.neck || v.arm, 'Specify a neck or arm')
export const jointPlan = z
  .object({ version: z.literal(1), jobs: z.array(job).min(1).max(32) })
  .strict()
export type JointJob = z.infer<typeof job>
export type JointPlan = z.infer<typeof jointPlan>
type Neck = z.infer<typeof neck>
type Arm = z.infer<typeof arm>
export class JointProblem extends Error {
  constructor(
    readonly shot: string,
    readonly frame: number,
    readonly target: string,
    readonly point: Point,
    readonly suggestion: string,
  ) {
    super(shot + ' · frame ' + frame + ' · ' + suggestion)
  }
}
function mix(a: Point, b: Point, t: number): Point {
  return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]
}
function curve(a: Point, m: Point, b: Point, t: number) {
  return mix(mix(a, m, t), mix(m, b, t), t)
}
function turn(a: Point, b: Point, c: Point) {
  return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
}
function intersects(a: Point, b: Point, c: Point, d: Point) {
  if (
    [0, 1].some(
      (i) =>
        Math.max(a[i]!, b[i]!) < Math.min(c[i]!, d[i]!) ||
        Math.min(a[i]!, b[i]!) > Math.max(c[i]!, d[i]!),
    )
  )
    return false
  return (
    turn(a, b, c) * turn(a, b, d) <= 0 && turn(c, d, a) * turn(c, d, b) <= 0
  )
}
// The line between the two collar points defines the local horizontal.
// Preserve its handedness in mirrored drawings.
export function neckPose(
  spec: Neck,
  top: [Point, Point],
  controls?: [Point, Point],
) {
  const [l, r] = top,
    [a, b] = spec.base
  const span = Math.hypot(b[0] - a[0], b[1] - a[1])
  if (span < 1e-4) return
  const across: Point = [(b[0] - a[0]) / span, (b[1] - a[1]) / span]
  const side = Math.sign(turn(a, b, spec.tip))
  const offset = (p: Point, x: number, y: number): Point => [
    p[0] + across[0] * x - across[1] * side * y,
    p[1] + across[1] * x + across[0] * side * y,
  ]
  const [u, v] = controls ?? [
    offset(mix(l, a, 0.65), spec.pinch, 0),
    offset(mix(r, b, 0.65), -spec.pinch, 0),
  ]
  if (side === 0 || side * turn(a, b, l) >= 0 || side * turn(a, b, r) >= 0)
    return
  const left: Point[] = [],
    right: Point[] = []
  for (let i = 0; i <= 32; i++) {
    const x = curve(l, u, a, i / 32),
      y = curve(r, v, b, i / 32)
    if ((y[0] - x[0]) * across[0] + (y[1] - x[1]) * across[1] < spec.width * 2)
      return
    left.push(x)
    right.push(y)
  }
  const ring = [...left, spec.tip, ...right.reverse()]
  const edge = (i: number) => ring[i % ring.length]!
  for (let i = 0; i < ring.length; i++)
    for (let j = i + 2; j < ring.length; j++) {
      if (!i && j === ring.length - 1) continue
      if (intersects(edge(i), edge(i + 1), edge(j), edge(j + 1))) return
    }
  const t = spec.shade,
    sl = curve(l, u, a, t),
    sr = curve(r, v, b, t)
  const shade = offset(mix(sl, sr, 0.5), 0, spec.drop)
  const base = `M${l} Q${u} ${a} L${spec.tip} ${b} Q${v} ${r}Z`
  const shadow = `M${l} Q${mix(l, u, t)} ${sl} Q${shade} ${sr} Q${mix(r, v, t)} ${r}Z`
  return { base, shadow }
}
function get(view: ReturnType<typeof inspectSvg>, name: string, type: string) {
  const el = view.byId.get(name)
  if (!el || el.localName !== type)
    throw Error('Expected ' + type + ' for ' + name)
  return el
}
function add(
  parent: Element,
  tag: string,
  attrs: Record<string, string | number>,
  before?: Element,
) {
  const el = parent.ownerDocument!.createElementNS(
    'http://www.w3.org/2000/svg',
    tag,
  )
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, String(v))
  parent.insertBefore(el, before ?? null)
  return el
}
function installNeck(
  p: StudioProject,
  s: FilmShot,
  fps: number,
  n: Neck,
  view: ReturnType<typeof inspectSvg>,
) {
  if (p.asset.kind !== 'svg') throw Error('Use SVG')
  const node = get(view, n.target, 'g')
  const jaw = get(view, n.jaw, 'g'),
    collar = get(view, n.collar, 'g')
  if (
    !node.lineNumber ||
    [jaw, collar].some(
      (el) =>
        el.lineNumber! < node.lineNumber! ||
        (el.lineNumber === node.lineNumber &&
          el.columnNumber! <= node.columnNumber!),
    )
  )
    throw Error('Paint the neck behind the jaw and collar')
  const pose = compileMotion(p.motion)
  const at = (id: string) =>
    svgTargetSpace(
      p.asset as Extract<typeof p.asset, { kind: 'svg' }>,
      pose,
      id,
    )
  const head = at(n.jaw),
    body = at(n.collar),
    slot = at(n.target)
  if (
    n.replacements.some(
      (v, i) =>
        v.frame < s.motionStartFrame ||
        v.frame >= s.motionStartFrame + s.durationFrames ||
        n.replacements.findIndex((a) => a.frame === v.frame) !== i,
    )
  )
    throw Error('Invalid or duplicate neck replacement')
  while (node.firstChild) node.removeChild(node.firstChild)
  for (let i = 0; i < s.durationFrames; i++) {
    const f = s.motionStartFrame + i,
      t = f / fps
    const m = mul(invert(body.at(t)), head.at(t))
    const local = mul(invert(slot.at(t)), body.at(t))
    const manual = n.replacements.find((v) => v.frame === f)
    const pose = neckPose(
      n,
      manual?.top ?? [transformPoint(m, n.top[0]), transformPoint(m, n.top[1])],
      manual?.controls,
    )
    if (!pose)
      throw new JointProblem(
        s.id,
        f,
        n.collar,
        mix(n.base[0], n.base[1], 0.5),
        'Neck contour folds. Draw a replacement top and two side controls in collar coordinates.',
      )
    const name = n.target + '-pose-' + f
    if (view.byId.has(name)) throw Error('Existing neck exposure ' + name)
    const group = add(node, 'g', {
      id: name,
      opacity: 0,
      transform: 'matrix(' + local.join(' ') + ')',
    })
    add(group, 'path', { d: pose.base, fill: n.skin, stroke: 'none' })
    add(group, 'path', { d: pose.shadow, fill: n.shadow, stroke: 'none' })
    add(group, 'path', {
      d: pose.base,
      fill: 'none',
      stroke: n.ink,
      'stroke-width': n.width,
      'stroke-linejoin': 'round',
    })
    const key = (frame: number, value: number) => ({ time: frame / fps, value })
    p.motion.tracks.push({
      id: name,
      target: name,
      property: 'visible',
      keys: [...(f ? [key(0, 0)] : []), key(f, 1), key(f + 1, 0)],
    })
  }
}
function installArm(view: ReturnType<typeof inspectSvg>, a: Arm) {
  const group = (name: string) => get(view, name, 'g')
  const upper = group(a.upper),
    lower = group(a.forearm),
    hand = group(a.hand),
    cuff = group(a.cuff)
  const sleeve = get(view, a.upperPath, 'path'),
    palm = get(view, a.palmPath, 'path')
  const original = palm.getAttribute('d')!
  if (
    lower.parentNode !== upper ||
    hand.parentNode !== lower ||
    cuff.parentNode !== lower ||
    palm.parentNode !== hand ||
    sleeve.parentNode !== upper ||
    view.byId.has(a.seat)
  )
    throw Error(
      'Expected articulated sleeve, forearm and hand with a separate cuff',
    )
  if (original.split(a.replace).length !== 2)
    throw Error('Identify one wrist edge in the palm contour')
  // A body behind a foreground prop may carry the seat in its own group.
  const mount = a.seatParent
    ? group(a.seatParent)
    : (upper.parentNode as Element)
  const shoulder = add(
    mount,
    'g',
    { id: a.seat },
    a.seatParent ? undefined : upper,
  )
  if (a.elbow) {
    const pad = get(view, a.elbow.target, 'ellipse')
    if (pad.parentNode !== upper)
      throw Error('Attach the elbow pad to the upper arm')
    pad.setAttribute('rx', String(a.elbow.rx))
    pad.setAttribute('ry', String(a.elbow.ry))
  }
  const ink = {
    stroke: a.ink,
    'stroke-width': a.width,
    'stroke-linejoin': 'round',
  }
  add(shoulder, 'path', { d: a.seatPath, fill: a.cloth, ...ink })
  sleeve.setAttribute('d', a.sleeve)
  sleeve.setAttribute('stroke', 'none')
  sleeve.setAttribute('fill', a.cloth)
  const outline = add(upper, 'path', { d: a.outline, fill: 'none', ...ink })
  upper.insertBefore(outline, sleeve.nextSibling)
  if (a.lower) {
    const fabric = get(view, a.lower.target, 'path')
    if (fabric.parentNode !== lower)
      throw Error('Attach the lower sleeve to the forearm')
    fabric.setAttribute('d', a.lower.d)
  }
  if (a.bridge)
    add(hand, 'path', { d: a.bridge, fill: a.skin, stroke: 'none' }, palm)
  const contour = a.dorsal?.contour ?? original
  if (contour.split(a.replace).length !== 2)
    throw Error('Keep the wrist edge in the hand view')
  palm.setAttribute('d', contour.replace(a.replace, a.extension))
  if (a.dorsal) {
    const d = a.dorsal
    const thumb = get(view, a.thumb, 'path'),
      seams = get(view, d.seams, 'path')
    if (thumb.parentNode !== hand || seams.parentNode !== hand)
      throw Error('Expected a thumb and folds in the hand')
    thumb.setAttribute('d', d.thumb)
    hand.removeChild(thumb)
    hand.insertBefore(thumb, hand.firstChild)
    const finger = get(view, d.index, 'path')
    if (a.reach && finger.parentNode !== group(a.reach.finger))
      throw Error('Expected a separately driven index finger')
    finger.setAttribute('d', d.tip)

    seams.setAttribute('d', d.folds)
    add(hand, 'path', { d: d.shade, fill: d.tone, stroke: 'none' }, seams)
  }
  if (a.crease) get(view, a.crease.target, 'path').setAttribute('d', a.crease.d)
  lower.removeChild(cuff)
  lower.insertBefore(cuff, hand.nextSibling)
}
export function applyJoints(input: unknown, request: unknown) {
  const film = parseFilm(input),
    plan = jointPlan.parse(request),
    source = fingerprint(film)
  const links: { shot: string; from: string; to: string }[] = []
  let count = 0
  for (const job of plan.jobs) {
    const i = film.shots.findIndex((s) => s.id === job.shot),
      s = film.shots[i]
    if (!s || links.some((l) => l.shot === s.id))
      throw Error('Missing or duplicate shot ' + job.shot)
    if (new Set(job.strips.map((s) => s.name)).size !== job.strips.length)
      throw Error('Duplicate strip')
    count += s.durationFrames
    if (count > 360) throw Error('Choose at most 360 frames')
    const from = s.project,
      to = 'joint-study-' + i
    if (Object.hasOwn(film.projects, to))
      throw Error('Output project already exists')
    const p = structuredClone(film.projects[from]!)
    if (
      p.asset.kind !== 'svg' ||
      p.asset.pathRig ||
      p.source.kind !== 'svg' ||
      p.source.text !== p.asset.source
    )
      throw Error('Use matching source and rigid SVG artwork')
    const view = inspectSvg(p.asset.source)
    if (job.neck) installNeck(p, s, film.fps, job.neck, view)
    if (job.arm) installArm(view, job.arm)
    p.source.text = p.asset.source = view.serialize()
    film.projects[to] = p
    s.project = to
    links.push({ shot: s.id, from, to })
  }
  const revised = parseFilm(film)
  return {
    film: revised,
    plan,
    undo: { version: 1 as const, source, edited: fingerprint(revised), links },
  }
}
