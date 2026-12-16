import { z } from 'zod'
import { fingerprint } from '../film/continuity/schema'
import { spacing, spacingSchema, turn, distance } from './interval'
import { sampleSpan } from './inbetweens'
import { validatePoseTiming } from './expressive'
import { exposureSheet, compileExposures, exposureBook } from './exposures'
import { emptyMotion, parseProject, type PropertyTrack } from '../motion/core'
import { pathData, contourMetrics } from '../motion/path-rig'
import { inspectSvg } from '../project/artwork'

const id = z.string().regex(/^[A-Za-z_][\w.-]{0,63}$/)
const coord = z.number().finite().min(-100000).max(100000)
const point = z.tuple([coord, coord])
const frame = z.number().int().min(0).max(4095)
const landmark = z.object({ id, role: id, p: point, i: point.optional(), o: point.optional() }).strict()
const key = z
  .object({
    frame,
    view: id,
    breakdown: id.optional(),
    nodes: z.array(landmark).min(1).max(96),
    arc: point.default([0, 0]),
    spacing: spacingSchema.optional(),
    swap: z.boolean().default(false),
    angle: coord.default(0),
    width: coord.positive().default(1),
  })
  .strict()
const ref = z.object({ part: id, node: id }).strict()
const part = z
  .object({
    id,
    kind: z.enum(['attachment', 'closed', 'open']),
    feature: id.optional(),
    spacing: spacingSchema.default('smooth'),
    keys: z.array(key).min(2).max(512),
    pins: z.array(z.object({ node: id, start: frame, end: frame, point }).strict()).default([]),
    protected: z.array(id).default([]),
    tolerance: z.number().positive().default(0.2),
  })
  .strict()
export const drawingPlan = z
  .object({
    version: z.literal(1),
    svg: z.string().max(8000000),
    sheet: exposureSheet,
    parts: z.array(part).min(1).max(64),
    seams: z.array(z.object({ a: ref, b: ref, tolerance: coord.nonnegative() }).strict()).default([]),
    confirmations: z.array(z.string().regex(/^[a-f0-9]{64}$/)).default([]),
  })
  .strict()
export type DrawingPlan = z.infer<typeof drawingPlan>
type Part = DrawingPlan['parts'][number]
type Key = Part['keys'][number]
type Node = Key['nodes'][number]
type Point = Node['p']
type Pose = Pick<Key, 'nodes' | 'width' | 'angle'>
type Sample = Pose & { d?: string; area: number; crossed: boolean }
type Span = { signature: string; frames: Sample[] }
type Issue = { part: string; start: number; end: number; code: string; message: string; token?: string }
const vec = ([x, y]: Point) => ({ x, y })
function measure(p: Part, { nodes, width, angle }: Pose): Sample {
  const pose = { nodes, width, angle }
  if (p.kind === 'attachment') return { ...pose, area: 0, crossed: false }
  const closed = p.kind === 'closed'
  const vertices = nodes.map((n) => ({ p: vec(n.p), i: vec(n.i ?? n.p), o: vec(n.o ?? n.p) }))
  const { signedArea: area, crossed } = contourMetrics(vertices, closed)
  return { ...pose, area, crossed, d: pathData([vertices], closed) }
}
export function keyOutline(part: Part, key: Key) {
  return measure(part, key).d
}
const unique = (ids: string[]) => new Set(ids).size === ids.length
function match(p: Part, a: Key, b: Key, plan: {sheet: {cuts: number[]}, confirmations: string[]}): Issue | undefined {
  const issue = (code: string, message: string, token?: string) => ({
    part: p.id,
    start: a.frame,
    end: b.frame,
    code,
    message,
    token,
  })
  if (a.swap) return
  const missing = (why: string) =>
    issue(
      'drawing-required',
      why + '. Supply a compatible drawing or hold to an explicit drawing swap at frame ' + b.frame,
    )
  if (a.view !== b.view) return missing('Different views')
  if (plan.sheet.cuts.some((f) => a.frame < f && f <= b.frame)) return missing('Shot cut')
  if (a.nodes.length !== b.nodes.length) return missing('Different segment counts')
  const left = measure(p, a),
    right = measure(p, b)
  if (p.kind === 'closed' && left.area * right.area <= 0) return missing('Reversed winding or collapsed key')
  let uncertain = false
  for (const [i, n] of a.nodes.entries()) {
    const m = b.nodes[i]!
    if (n.role !== m.role || !!n.i !== !!m.i || !!n.o !== !!m.o) return missing('Segment mismatch at ' + n.id)
    if (n.id !== m.id) {
      if (
        b.nodes.some((v) => v.id === n.id) ||
        a.nodes.some((v) => v.id === m.id) ||
        a.nodes.filter((v) => v.role === n.role).length !== 1
      )
        return missing('Ambiguous landmark ' + n.id)
      uncertain = true
    }
  }
  if (uncertain) {
    const token = fingerprint([p.id, a.view, a.nodes, b.nodes])
    if (!plan.confirmations.includes(token))
      return issue('confirm', 'Review the renamed landmarks on the overlay', token)
  }
}
function between(p: Part, a: Key, b: Key, f: number): Sample {
  const t = spacing((f - a.frame) / (b.frame - a.frame), a.spacing ?? p.spacing)
  if (f === b.frame) return measure(p, b)
  if (f === a.frame) return measure(p, a)
  const mix = (x: number, y: number) => x + (y - x) * t
  const xy = (u: Point, v: Point): Point => [
    mix(u[0], v[0]) + 4 * t * (1 - t) * a.arc[0],
    mix(u[1], v[1]) + 4 * t * (1 - t) * a.arc[1],
  ]
  const nodes = a.nodes.map((n, i) => {
    const m = b.nodes[i]!
    const fixed = f === a.frame || a.swap || p.protected.includes(n.id)
    const out: Node = fixed
      ? { ...n }
      : {
          id: n.id,
          role: n.role,
          p: xy(n.p, m.p),
          ...(n.i ? { i: xy(n.i, m.i!) } : {}),
          ...(n.o ? { o: xy(n.o, m.o!) } : {}),
        }
    const pin = p.pins.find((s) => s.node === n.id && s.start <= f && f < s.end)
    if (pin) {
      const shift = ([x, y]: Point): Point => [x + pin.point[0] - out.p[0], y + pin.point[1] - out.p[1]]
      if (out.i) out.i = shift(out.i)
      if (out.o) out.o = shift(out.o)
      out.p = pin.point
    }
    return out
  })
  return measure(p, {
    nodes,
    width: a.swap ? a.width : mix(a.width, b.width),
    angle: a.swap ? a.angle : mix(a.angle, turn(a.angle, b.angle)),
  })
}
function validate(p: Part, last: number) {
  if (p.keys[0]!.frame !== 0 || p.keys.at(-1)!.frame !== last) throw Error('Missing endpoint on ' + p.id)
  validatePoseTiming(p.keys.map((k) => ({ id: p.id, source: k.frame, frame: k.frame, hold: 0 })))
  if (!unique(p.keys.flatMap((k) => (k.breakdown ? [k.breakdown] : []))))
    throw Error('Duplicate breakdown on ' + p.id)
  for (const k of p.keys) {
    if (
      !unique(k.nodes.map((n) => n.id)) ||
      (p.kind === 'attachment' ? k.nodes.length !== 1 : k.nodes.length < (p.kind === 'closed' ? 3 : 2))
    )
      throw Error('Invalid landmarks on ' + p.id)
    if (p.kind !== 'attachment' && (k.width !== 1 || k.angle !== 0))
      throw Error('Use contour handles on ' + p.id)
    for (const name of p.protected) {
      const rest = p.keys[0]!.nodes.find((n) => n.id === name)
      if (!rest || fingerprint(rest) !== fingerprint(k.nodes.find((n) => n.id === name) ?? null))
        throw Error('Protected silhouette changed on ' + p.id)
    }
  }
  for (const [i, s] of p.pins.entries()) {
    if (
      s.end > last + 1 ||
      s.start >= s.end ||
      p.pins.slice(0, i).some((v) => v.node === s.node && s.start < v.end && v.start < s.end)
    )
      throw Error('Invalid contact on ' + p.id)
    for (const [index, k] of p.keys.entries()) {
      if (k.frame >= s.end || (p.keys[index + 1]?.frame ?? last + 1) <= s.start) continue
      const n = k.nodes.find((n) => n.id === s.node)
      if (!n || ((k.frame >= s.start || p.protected.includes(s.node)) && distance(n.p, s.point) > 0))
        throw Error('Contact conflicts with key on ' + p.id + ' at ' + k.frame)
    }
  }
}

export function inspectDrawings(input: unknown, prior?: Map<string, Span>) {
  const plan = drawingPlan.parse(input),
    { sheet, parts } = plan
  if (sheet.frames > 4096 || sheet.frames * parts.length > 32000 || !unique(parts.map((p) => p.id)))
    throw Error('Invalid drawing count or duplicate part')
  const { byId, root } = inspectSvg(plan.svg)
  const source = parseProject({
    version: 1,
    source: { kind: 'svg', text: plan.svg },
    asset: { kind: 'svg', source: plan.svg, anchors: {} },
    motion: emptyMotion(),
  })
  const exposed = compileExposures(exposureBook(source, sheet))
  const issues: Issue[] = [],
    rebuilt: string[] = [],
    cache = new Map<string, Span>(),
    poses = new Map<string, Sample[]>()
  const revision = fingerprint(plan)
  for (const p of parts) {
    const el = byId.get(p.id)
    if (
      !el ||
      el.parentNode !== root ||
      el.localName !== 'g' ||
      el.hasAttribute('transform') ||
      el.hasAttribute('display') ||
      el.hasAttribute('visibility') ||
      Number(el.getAttribute('opacity') ?? 1) <= 0
    )
      throw Error('Expected untransformed root group ' + p.id)
    if (
      p.kind !== 'attachment' &&
      (el.getElementsByTagName('*').length !== 1 ||
        !el.getElementsByTagName('path').item(0) ||
        exposed.rows.has(p.id))
    )
      throw Error('Expected one contour template on ' + p.id)
    validate(p, sheet.frames - 1)
    const row: Sample[] = []
    for (let i = 1; i < p.keys.length; i++) {
      const a = p.keys[i - 1]!,
        b = p.keys[i]!,
        key = p.id + '@' + a.frame + '-' + b.frame
      const fault = match(p, a, b, plan)
      if (fault) {
        issues.push(fault)
        continue
      }
      const sig = fingerprint([
        a,
        b,
        p.spacing,
        p.kind,
        p.protected,
        p.pins.filter((s) => s.start <= b.frame && s.end > a.frame),
      ])
      const span = sampleSpan(prior?.get(key), sig, a.frame, b.frame, (f) => between(p, a, b, f))
      cache.set(key, span)
      if (span !== prior?.get(key)) rebuilt.push(key)
      for (const [j, pose] of span.frames.entries()) {
        const f = a.frame + j
        if (row[f]) continue
        row[f] = pose
        const flag = (code: string, message: string) =>
          issues.push({ part: p.id, start: f, end: f + 1, code, message })
        if (pose.crossed) flag('crossing', 'Contour crosses itself')
        const first = span.frames[0]!.area,
          last = span.frames.at(-1)!.area
        const expected = a.swap && f < b.frame ? first : first + ((last - first) * j) / (b.frame - a.frame)
        if (
          p.kind === 'closed' &&
          (Math.abs(pose.area) < 1e-5 ||
            pose.area * expected <= 0 ||
            Math.abs(pose.area / expected - 1) > p.tolerance)
        )
          flag('volume', 'Check area or winding')
      }
    }
    poses.set(p.id, row)
  }
  const visible = (id: string, f: number) => !exposed.rows.has(id) || !!exposed.rows.get(id)![f]!.drawing
  for (let f = 0; f < sheet.frames; f++) {
    const features = new Set<string>()
    for (const p of parts)
      if (p.feature && visible(p.id, f)) {
        if (features.has(p.feature))
          issues.push({
            part: p.id,
            start: f,
            end: f + 1,
            code: 'duplicate',
            message: 'Multiple visible ' + p.feature,
          })
        features.add(p.feature)
      }
    for (const seam of plan.seams) {
      const at = (r: typeof seam.a) => {
        if (!poses.has(r.part)) throw Error('Unknown seam target ' + r.part)
        const pose = poses.get(r.part)![f]
        if (!pose) return
        const n = pose.nodes.find((n) => n.id === r.node)
        if (!n) throw Error('Missing seam landmark ' + r.node)
        return n.p
      }
      const a = at(seam.a),
        b = at(seam.b)
      if (a && b && visible(seam.a.part, f) && visible(seam.b.part, f) && distance(a, b) > seam.tolerance)
        issues.push({
          part: seam.a.part,
          start: f,
          end: f + 1,
          code: 'seam',
          message: 'Gap to ' + seam.b.part,
        })
    }
  }
  return { plan, revision, issues, rebuilt, cache, poses, rows: exposed.rows }
}
export type DrawingReview = ReturnType<typeof inspectDrawings>

// Contours become independent M79 swaps. Rigid details remain editable Studio channels.
export function bakeDrawings(review: DrawingReview) {
  const { plan, poses, issues } = review
  if (fingerprint(plan) !== review.revision) throw Error('Stale drawing review')
  if (issues.length) throw Error('Unresolved drawing interval: ' + JSON.stringify(issues[0]))
  const { byId, serialize } = inspectSvg(plan.svg)
  const sheet = structuredClone(plan.sheet),
    motion = emptyMotion()
  for (const part of plan.parts) {
    const group = byId.get(part.id)!,
      samples = poses.get(part.id)!
    if (part.kind === 'attachment') {
      group.setAttribute('data-motion-units', 'document')
      const channels = {
        x: (s: Sample) => s.nodes[0]!.p[0],
        y: (s: Sample) => -s.nodes[0]!.p[1],
        rotation: (s: Sample) => s.angle,
        scaleX: (s: Sample) => s.width,
      }
      for (const property of Object.keys(channels) as (keyof typeof channels)[]) {
        const keys: PropertyTrack['keys'] = []
        samples.forEach((pose, f) => {
          const value = channels[property](pose)
          if (keys.at(-1)?.value !== value) keys.push({ time: f / sheet.fps, value, ease: 'hold' })
        })
        motion.tracks.push({
          id: 'drawing:' + property + ':' + part.id,
          target: part.id,
          property,
          pivot: { kind: 'point', space: 'document', x: 0, y: 0 },
          keys,
        })
      }
    } else {
      const template = group.getElementsByTagName('path').item(0)!
      if (template.hasAttribute('transform') || template.hasAttribute('id'))
        throw Error('Use an anonymous untransformed template on ' + part.id)
      group.removeChild(template)
      const bank = new Map<string, string>(),
        ranges: { drawing: string; start: number; end: number }[] = []
      for (const [f, s] of samples.entries()) {
        const d = s.d!
        if (!bank.has(d)) {
          if (bank.size === 128)
            throw Error('Split ' + part.id + ' into shots with at most 128 unique drawings')
          const drawing = 'ib-' + part.id + '-' + f
          const g = group.ownerDocument!.createElementNS('http://www.w3.org/2000/svg', 'g')
          g.setAttribute('id', drawing)
          const path = template.cloneNode(true) as typeof template
          path.setAttribute('d', d)
          g.appendChild(path)
          group.appendChild(g)
          bank.set(d, drawing)
        }
        const drawing = bank.get(d)!
        if (ranges.at(-1)?.drawing === drawing) ranges.at(-1)!.end++
        else ranges.push({ drawing, start: f, end: f + 1 })
      }
      sheet.layers.push({ id: part.id, drawings: [...bank.values()], ranges })
    }
  }
  const svg = serialize()
  const base = parseProject({
    version: 1,
    source: { kind: 'svg', text: svg },
    asset: { kind: 'svg', source: svg, anchors: {} },
    motion,
  })
  return compileExposures(exposureBook(base, sheet))
}
export type DrawingEdit =
  | { op: 'retime'; name: string; frame: number }
  | { op: 'confirm'; token: string }
  | { op: 'insert'; part: string; frame: number; name: string }
  | { op: 'guide'; part: string; frame: number; arc: Point; spacing: Part['spacing'] }
  | { op: 'swap'; part: string; frame: number }
export function reviseDrawing(review: DrawingReview, revision: string, edit: DrawingEdit) {
  if (revision !== review.revision || revision !== fingerprint(review.plan)) throw Error('Stale drawing edit')
  const plan = structuredClone(review.plan)
  if (edit.op === 'confirm') {
    if (!review.issues.some((i) => i.token === edit.token && i.code === 'confirm'))
      throw Error('Unknown landmark match')
    plan.confirmations.push(edit.token)
  } else if (edit.op === 'retime') {
    let found = false
    for (const part of plan.parts)
      for (const k of part.keys)
        if (k.breakdown === edit.name) {
          if (k.swap || plan.sheet.cuts.includes(k.frame) || part.keys[part.keys.indexOf(k) - 1]?.swap)
            throw Error('Pinned drawing switch')
          k.frame = edit.frame
          found = true
        }
    if (!found) throw Error('Select a breakdown')
  } else {
    const p = plan.parts.find((p) => p.id === edit.part)
    if (!p) throw Error('Unknown part')
    const k = p.keys.find((k) => k.frame === edit.frame)
    if (edit.op === 'insert') {
      const pose = review.poses.get(p.id)![edit.frame]
      const from = p.keys.filter((k) => k.frame < edit.frame).at(-1)
      if (k || !pose || !from || from.swap) throw Error('Choose a compatible intermediate frame')
      const { angle, width, nodes } = pose
      p.keys.push({ ...from, frame: edit.frame, breakdown: edit.name, angle, width, nodes, arc: [0, 0] })
      p.keys.sort((a, b) => a.frame - b.frame)
    } else {
      if (!k || k === p.keys.at(-1)) throw Error('Missing outgoing interval')
      if (edit.op === 'swap') k.swap = true
      else {
        if (k.swap) throw Error('Cannot guide a swap')
        k.arc = edit.arc
        k.spacing = edit.spacing
      }
    }
  }
  return inspectDrawings(plan, review.cache)
}

// Sample a stand-alone approved contour with the same correspondence checks
// as a drawing sheet. View changes require an authored breakdown.
export function contourSpan(input: unknown) {
  const p = part.parse(input)
  const last = p.keys.at(-1)!.frame
  validate(p, last)
  if (p.kind === 'attachment' || p.keys.length !== 2 || p.keys[0]!.swap)
    throw Error('Expected two matched contour keys')
  const [a, b] = p.keys as [Key, Key]
  const problem = match(p, a, b, { sheet: { cuts: [] }, confirmations: [] })
  if (problem) throw Error('Draw a breakdown. ' + problem.message)
  const initialArea = measure(p, a).area
  return sampleSpan(undefined, fingerprint(p), 0, last, (f) => {
    const pose = between(p, a, b, f)
    if (pose.crossed || (p.kind === 'closed' && pose.area * initialArea <= 0))
      throw Error('Draw a breakdown. Invalid silhouette at ' + f)
    return pose.d!
  }).frames
}
