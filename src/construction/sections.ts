// Transfers between plan, elevation and sections. X is the common station.
// Sections run around X from +Z toward +Y. Widths are true half-breadths.
import { z } from 'zod'
import { SurfacePrint } from './transfer'
import { ArcChart } from './arc-chart'
import { triangulate } from './contour'
import { continueSections, type SectionTangent } from './extension'
import {
  type V,
  type P,
  vec,
  xy,
  num,
  positive,
  placement,
  cross,
  range,
  sample,
  add,
  sub,
  mix,
  mul,
  dist,
  dot,
  norm,
  clamp,
  lerp,
  close,
  spline,
  tau,
} from './space'
import { hex } from '../illustration/art'
import { type Part, type Surface } from './board'
import { signPow, planeAxes } from './forms'

const rail = z.array(xy).min(2).max(60)
const section = z
  .object({
    x: num,
    low: num,
    high: num,
    halfWidth: positive,
    offset: num.default(0),
    power: positive.min(0.18).max(2).default(1),
  })
  .strict()
export type Section = z.infer<typeof section>
const graphic = z
  .object({
    id: placement.id.optional(),
    fill: hex.optional(),
    outline: z.boolean().default(true),
    points: z.array(xy).min(2).max(120),
    closed: z.boolean().default(false),
    mode: z.enum(['wrap', 'project']).default('wrap'),
    pen: z.enum(['accent', 'line', 'thin', 'shine', 'crease']).default('accent'),
    width: positive.max(12).default(1),
  })
  .strict()
const deformation = z.object({ x: num, turn: num, run: positive, arc: positive, depth: num }).strict()
const cut = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('plane'), point: vec, normal: vec }).strict(),
  z.object({ kind: z.literal('bore'), point: vec, axis: vec, radius: positive }).strict(),
  z
    .object({
      kind: z.literal('slot'),
      point: vec,
      axis: vec,
      width: positive,
      height: positive,
      up: vec.default([0, 1, 0]),
    })
    .strict(),
])
export type Cut = z.infer<typeof cut>
const socket = z.object({ id: placement.id, x: num, turn: num }).strict()
const tip = section.partial({ offset: true, power: true })
const extension = z
  .object({
    before: tip.optional(),
    after: tip.optional(),
    steps: z.number().int().min(3).max(32).default(12),
  })
  .strict()
const common = {
  ...placement,
  extend: extension.optional(),
  sockets: z.array(socket).max(32).default([]),
  contact: z.boolean().default(false),
  along: z.number().int().min(3).max(100).default(24),
  around: z.number().int().min(8).max(96).default(32),
  color: hex.default('#bdc8cd'),
  cuts: z.array(cut).max(8).default([]),
  details: z.array(graphic).max(48).default([]),
  sculpt: z.array(deformation).max(24).default([]),
  contours: z.array(num).max(24).default([]),
  rails: z.array(num).max(24).default([]),
  cap: z.boolean().default(true),
  crease: num.min(0).max(180).default(68),
}
export const loftItem = z
  .object({ ...common, type: z.literal('loft'), sections: z.array(section).min(2).max(48) })
  .strict()
export const orthoItem = z
  .object({
    ...common,
    type: z.literal('orthos'),
    upper: rail,
    lower: rail,
    width: rail,
    center: rail.optional(),
    power: num.min(0.18).max(2).default(1),
  })
  .strict()
export const combineItem = z
  .object({
    ...placement,
    type: z.literal('combine'),
    side: rail,
    top: rail,
    symmetric: z.boolean().default(true),
    steps: z.number().int().min(2).max(128).default(36),
    bands: z.boolean().default(false),
  })
  .strict()
export const sliceItem = z
  .object({
    ...placement,
    type: z.literal('slice'),
    sections: z.array(z.array(vec).min(3).max(100)).min(2).max(96),
    point: vec,
    normal: vec,
    crop: z.boolean().default(false),
    color: hex.default('#b69f92'),
  })
  .strict()
export const patchItem = z
  .object({
    ...placement,
    type: z.literal('patch'),
    // Controls on corresponding longitudinal rails. All interpolation passes
    // through the supplied stations, so neighboring patches share their edge.
    rails: z.array(z.array(vec).min(2).max(64)).min(2).max(24),
    bands: z
      .array(
        z
          .object({
            direction: z.enum(['along', 'across']).default('along'),
            start: num.min(0).max(1),
            end: num.min(0).max(1),
            color: hex,
          })
          .strict(),
      )
      .max(16)
      .default([]),
    steps: z.number().int().min(1).max(12).default(5),
    tension: num.min(0).max(1.4).default(0.85),
    color: hex.default('#c49053'),
    contact: z.boolean().default(false),
    weight: positive.max(6).default(0.94),
    crease: num.min(0).max(180).default(90),
    seams: z.array(num.min(0).max(1)).max(12).default([]),
    contours: z.array(num.min(0).max(1)).max(12).default([]),
  })
  .strict()
export const sectionItems = [patchItem, loftItem, orthoItem, combineItem, sliceItem] as const
export type SectionItem = z.infer<(typeof sectionItems)[number]>
type Loft = z.infer<typeof loftItem> | z.infer<typeof orthoItem>

/** Monotone cubic interpolation prevents a positive radius from dipping
 * through the center plane at the nose, even on unevenly spaced stations. */
export function profile(ps: P[]) {
  if (ps.length < 2 || ps.some((p, i) => i > 0 && p[0] <= ps[i - 1]![0]))
    throw Error('Give the profile strictly increasing X stations')
  const slope = ps.slice(1).map(([x, y], i) => (y - ps[i]![1]) / (x - ps[i]![0]))
  const d = ps.map((_, i) => {
    const a = slope[i - 1],
      b = slope[i]
    if (a == null) return b!
    if (b == null) return a
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  })
  const interval = (x: number) => {
    if (x < ps[0]![0] - 1e-8 || x > ps[ps.length - 1]![0] + 1e-8)
      throw Error('Requested station lies outside the view')
    let i = 0
    while (i < ps.length - 2 && x > ps[i + 1]![0]) i++
    const [a, b] = ps[i]!,
      [c, e] = ps[i + 1]!,
      h = c - a,
      t = clamp((x - a) / h)
    return { i, b, e, h, t }
  }
  const at = (x: number) => {
    const { i, b, e, h, t } = interval(x)
    return lerp(b, e, t * t * (3 - 2 * t)) + t * (1 - t) * h * ((1 - t) * d[i]! - t * d[i + 1]!)
  }
  const derivative = (x: number) => {
    const { i, b, e, h, t } = interval(x)
    return ((e - b) * 6 * t * (1 - t)) / h + (1 - t) * (1 - 3 * t) * d[i]! + t * (3 * t - 2) * d[i + 1]!
  }
  return Object.assign(at, { derivative })
}
function shared(ps: P[][]): P {
  const a = Math.max(...ps.map((r) => r[0]![0])),
    b = Math.min(...ps.map((r) => r[r.length - 1]![0]))
  if (a >= b) throw Error('Orthographic views need a shared station range')
  return [a, b]
}
export function twoCurve(side: P[], top: P[]) {
  const y = profile(side),
    z = profile(top)
  return { domain: shared([side, top]), at: (x: number): V => [x, y(x), z(x)] }
}
export function readSections(s: Loft) {
  const rows = s.type === 'loft' ? s.sections : undefined
  function track(k: keyof Section) {
    return rows!.map((r) => [r.x, r[k]] as P)
  }
  const [upper, lower, width, offset, powers] =
    s.type === 'orthos'
      ? [s.upper, s.lower, s.width, s.center, undefined]
      : [track('high'), track('low'), track('halfWidth'), track('offset'), track('power')]
  const rails = [upper, lower, width, ...(offset ? [offset] : [])]
  const [a, b] = shared(rails)
  const top = profile(upper),
    bottom = profile(lower),
    half = profile(width),
    center = offset ? profile(offset) : () => 0
  const pow = powers ? profile(powers) : () => (s.type === 'orthos' ? s.power : 1)
  const stations = Array.from(
    new Set(rails.flatMap((line) => line.map((q) => q[0])).filter((x) => x >= a && x <= b)),
  ).sort((x, y) => x - y)
  const base = (x: number): Section => {
    const low = bottom(x),
      high = top(x),
      halfWidth = half(x)
    if (low >= high || halfWidth <= 0) throw Error('Sections need positive height and half-width at X=' + x)
    return { x, low, high, halfWidth, offset: center(x), power: pow(x) }
  }
  const slope = (x: number): SectionTangent => ({
    high: top.derivative(x),
    low: bottom.derivative(x),
    halfWidth: half.derivative(x),
    offset: 'derivative' in center ? center.derivative(x) : 0,
    power: 'derivative' in pow ? pow.derivative(x) : 0,
  })
  const before = s.extend?.before ? continueSections(base(a), slope(a), s.extend.before, -1) : undefined
  const after = s.extend?.after ? continueSections(base(b), slope(b), s.extend.after, 1) : undefined
  if (s.extend && !before && !after) throw Error('Choose an end to extend')
  const at = (x: number): Section => (x < a && before ? before.at(x) : x > b && after ? after.at(x) : base(x))
  const extensions = [before, after].flatMap((e) => (e ? [e] : []))
  const steps = s.extend?.steps ?? 12
  const additional = extensions.flatMap((e) => sample(steps, (t) => lerp(e.station, e.end, t)))
  const original = sample(s.along, (t) => lerp(a, b, t))
  if (before) stations.unshift(before.end)
  if (after) stations.push(after.end)
  // Retain the old sampling grid. Additional rows must not move old
  // markers or introduce a different approximation inside the base.
  const xs = Array.from(new Set([...stations, ...original, ...additional]))
    .sort((x, y) => x - y)
    .filter((x, i, l) => !i || x - l[i - 1]! > 1e-8)
  return { a: before?.end ?? a, b: after?.end ?? b, stations, at, xs, extensions }
}
export function surfacePoint(s: Section, turn: number, sculpt: z.infer<typeof deformation>[] = []): V {
  const t = turn * tau,
    sy = signPow(Math.sin(t), s.power),
    sz = signPow(Math.cos(t), s.power)
  let q: V = [s.x, lerp(s.low, s.high, (sy + 1) / 2), s.offset + s.halfWidth * sz]
  for (const d of sculpt) {
    const a = turn - d.turn,
      ds = (s.x - d.x) / d.run,
      dt = (a - Math.round(a)) / d.arc
    const r = clamp(1 - ds * ds - dt * dt)
    if (r > 0) q = add(q, norm([0, sy, sz]), d.depth * r * r)
  }
  return q
}
/** Advance by true perimeter distance, not a projected X or a fixed angle.
 * A cylinder is developable. A doubly curved surface preserves the specified
 * arc length per section but cannot keep every inter-section distance. */
export function wrapDistance(ring: (t: number) => V, s: number, samples = 256) {
  const sign = Math.sign(s) || 1
  let a = ring(0),
    d = 0
  for (let i = 1; i <= samples; i++) {
    const b = ring((sign * i) / samples),
      step = dist(a, b)
    if (d + step >= Math.abs(s) - 1e-10) return mix(a, b, clamp((Math.abs(s) - d) / (step || 1)))
    a = b
    d += step
  }
  throw Error('Graphic travels more than one circumference')
}
export function cutDistance(c: Cut): (p: V) => number {
  if (c.kind === 'plane') {
    const n = norm(c.normal)
    return (p) => dot(sub(p, c.point), n)
  }
  const a = norm(c.axis)
  if (c.kind === 'bore')
    return (p) => {
      const v = sub(p, c.point)
      return Math.hypot(...add(v, a, -dot(a, v))) - c.radius
    }
  const [v, u] = planeAxes(a, c.up)
  if (Math.abs(dot(norm(c.up), a)) > 0.99999) throw Error('Slot up and axis must differ')
  return (p) =>
    Math.max(
      Math.abs(dot(sub(p, c.point), u)) - c.width / 2,
      Math.abs(dot(sub(p, c.point), v)) - c.height / 2,
    )
}
/** Clip an arbitrary triangle mesh against oriented planes, holes or
 * cutouts. Intersections shared by two cells reuse the same vertex. */
export function trim(vertices: V[], indices: number[][], c: Cut, chart?: ArcChart) {
  const value = cutDistance(c),
    vs = vertices.slice(),
    faces: number[][] = [],
    segments: V[][] = []
  const signed = vs.map(value),
    cache = new Map<string, number>()
  function edge(i: number, j: number) {
    if (Math.abs(signed[i]!) < 1e-10) return i
    if (Math.abs(signed[j]!) < 1e-10) return j
    const k = Math.min(i, j) + ',' + Math.max(i, j)
    if (cache.has(k)) return cache.get(k)!
    let a = vs[i]!,
      b = vs[j]!
    const positive = signed[i]! >= 0
    for (let t = 0; t < 29; t++) {
      const m = mix(a, b)
      if (value(m) >= 0 === positive) a = m
      else b = m
    }
    const q = vs.push(mix(a, b)) - 1
    if (chart) chart.split(q, i, j, dist(vs[i]!, vs[q]!) / dist(vs[i]!, vs[j]!))
    cache.set(k, q)
    return q
  }
  for (const poly of indices) {
    const kept: number[] = [],
      cuts = new Set<number>()
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i]!,
        b = poly[(i + 1) % poly.length]!,
        inside = signed[a]! >= -1e-10,
        next = signed[b]! >= -1e-10
      if (inside) kept.push(a)
      if (inside !== next) {
        const k = edge(a, b)
        kept.push(k)
        cuts.add(k)
      } else if (Math.abs(signed[a]!) < 1e-10) cuts.add(a)
    }
    const unique = Array.from(new Set(kept))
    if (unique.length >= 3) faces.push(unique)
    if (cuts.size === 2) segments.push(Array.from(cuts, (k) => vs[k]!))
  }
  return { vs, faces, segments }
}
export function sectionMesh(p: Part, id: string, sections: V[][], cuts: Cut[], o: Surface = {}) {
  const n = sections[0]!.length,
    m = sections.length
  if (sections.some((row) => row.length !== n))
    throw Error('Use the same number of vertices for each section')
  if (!cuts.length) {
    p.skin(id, sections, o)
    return
  }
  let vs = sections.flat(),
    faces: number[][] = []
  for (let i = 1; i < m; i++)
    for (let j = 0; j < n; j++) {
      const a = (i - 1) * n + j,
        b = (i - 1) * n + ((j + 1) % n)
      faces.push([a, b, b + n], [b + n, a + n, a])
    }
  if (o.cap ?? true)
    for (const k of [0, m - 1]) {
      const index =
        vs.push(
          mul(
            sections[k]!.reduce((a, b) => add(a, b), [0, 0, 0] as V),
            1 / n,
          ),
        ) - 1
      for (let j = 0; j < n; j++) {
        const f = [index, k * n + j, k * n + ((j + 1) % n)]
        faces.push(k ? f : f.reverse())
      }
    }
  for (const [i, cut] of cuts.entries()) {
    const result = trim(vs, faces, cut, o.chart)
    vs = result.vs
    faces = result.faces
    p.measure(id + '-cut-' + i, { segments: result.segments.length, faces: faces.length })
    for (const line of result.segments) p.guide(id + '-cut', line, 'landmarks', 'accent', 1.4)
    if (!result.segments.length)
      p.warn('Cut ' + i + ' misses sampled sections. Check its placement or increase resolution.')
  }
  p.mesh(id, vs, faces, o)
}

function drawLoft(p: Part, s: Loft) {
  const { a, b, at, stations, xs, extensions } = readSections(s)
  const ringAt = (x: number) => {
    const section = at(x)
    return (turn: number) => surfacePoint(section, turn, s.sculpt)
  }
  for (const fix of s.sockets) {
    const { x, turn } = fix,
      h = (b - a) * 0.0001
    const t = sub(ringAt(Math.min(b, x + h))(turn), ringAt(Math.max(a, x - h))(turn))
    const w = sub(ringAt(x)(turn + 0.0001), ringAt(x)(turn - 0.0001))
    p.socket('socket-' + fix.id, ringAt(x)(turn), t, cross(norm(t), norm(w)))
  }
  const samples = xs.map(ringAt)
  const grid = samples.map((row) => range(s.around, (j) => row(j / s.around)))
  const cuts = s.cuts.map(cutDistance)
  const visible = (q: V) => cuts.every((f) => f(q) >= -1e-5)
  function trace(id: string, ps: V[], pen: z.infer<typeof graphic>['pen'], width = 1) {
    let run: V[] = []
    const flush = () => {
      if (run.length > 1) p.line(id, run, { pen, weight: width, lift: 0.012 })
      run = []
    }
    for (const q of ps)
      if (visible(q)) run.push(q)
      else flush()
    flush()
  }
  const start = p.board.faces.length
  const chart = s.details.some((d) => d.fill && d.mode === 'wrap')
    ? new ArcChart(samples, s.around)
    : undefined
  sectionMesh(p, 'body', grid, s.cuts, {
    chart,
    color: s.color,
    cap: s.cap,
    crease: s.crease,
    contact: s.contact,
  })
  if (extensions.length) {
    p.measure(
      'extensions',
      extensions.map(({ station, end, handle, slopes }) => ({ station, end, handle, slopes })),
    )
    for (const e of extensions) {
      const x = e.station,
        where = e.end < x ? 'before' : 'after'
      const start = at(x),
        h = e.handle * Math.sign(e.end - x),
        end = at(e.end)
      const join: V = [x, (start.high + start.low) / 2, start.offset]
      const destination: V = [e.end, (end.high + end.low) / 2, end.offset]
      p.pin(where + '-join', join)
      p.pin(where + '-end', destination)
      p.guide(
        'extension-run',
        [
          [x, 0, 0],
          [e.end, 0, 0],
        ],
        'landmarks',
        'axis',
      )
      for (const k of ['low', 'high'] as const)
        p.guide(
          'tangent',
          [
            [x - h, start[k] - h * e.slopes[k], start.offset - h * e.slopes.offset],
            [x + h, start[k] + h * e.slopes[k], start.offset + h * e.slopes.offset],
          ],
          'landmarks',
          'accent',
        )
    }
  }
  for (const [index, x] of stations.entries()) {
    const row = ringAt(x),
      u = at(x)
    const key =
      x === s.extend?.before?.x
        ? 'before-tip'
        : x === s.extend?.after?.x
          ? 'after-tip'
          : 'station-' + (index - Number(!!s.extend?.before))
    p.pin(key, [x, (u.low + u.high) / 2, u.offset])
    p.pin(key + '-top', row(0.25))
    p.pin(key + '-bottom', row(0.75))
    p.pin(key + '-near', row(0))
    p.pin(key + '-far', row(0.5))
    p.guide('section', sample(s.around, row), 'forms', 'under')
    p.guide(
      'height',
      [
        [x, u.low, u.offset],
        [x, u.high, u.offset],
      ],
      'landmarks',
      'bone',
    )
    p.guide('breadth', [row(0), row(0.5)], 'landmarks', 'bone')
  }
  for (const turn of [0, 0.25, 0.5, 0.75])
    p.guide(
      'primary',
      samples.map((row) => row(turn)),
      'gesture',
      'accent',
    )
  for (const turn of s.rails)
    trace(
      'seam',
      samples.map((row) => row(turn)),
      'thin',
    )
  for (const x of s.contours) trace('contour', sample(s.around, ringAt(x)), 'thin')
  p.measure(
    'sections',
    stations.map((x) => at(x)),
  )
  const printNames = new Set<string>()
  const outlines: (() => void)[] = []
  let projected: SurfacePrint | undefined, wrapped: SurfacePrint | undefined
  for (const [index, g] of s.details.entries()) {
    const name = 'detail-' + (g.id ?? index)
    if (printNames.has(name)) throw Error('Use each detail id once')
    printNames.add(name)
    if (!g.outline && !g.fill) throw Error('Supply a fill or enable the graphic outline')
    if (
      g.mode === 'wrap' &&
      stations.some(
        (x) =>
          Math.abs(at(x).halfWidth - at(a).halfWidth) > 1e-6 ||
          Math.abs(at(x).high - at(x).low - (at(a).high - at(a).low)) > 1e-6,
      )
    )
      p.warn(
        'Variable section. Wrap preserves distance around individual sections. Inspect the space between them for stretch.',
      )
    function place([x, y]: P) {
      const row = ringAt(x)
      if (g.mode === 'wrap') return wrapDistance(row, y)
      // First crossing on the +Z side of the surface at the given height.
      let best: V | undefined
      let a = row(-0.25)
      for (let i = 1; i <= 128; i++) {
        const b = row(i / 128 - 0.25)
        if ((y - a[1]) * (y - b[1]) <= 0 && Math.abs(a[1] - b[1]) > 1e-12) {
          const q = mix(a, b, (y - a[1]) / (b[1] - a[1]))
          if (!best || q[2] > best[2]) best = q
        }
        a = b
      }
      if (!best) throw Error('Projected shape misses the skin at X=' + x)
      return best
    }
    const boundary =
      g.fill && g.points[0]![0] === g.points.at(-1)![0] && g.points[0]![1] === g.points.at(-1)![1]
        ? g.points.slice(0, -1)
        : g.points
    const points = g.closed || g.fill ? close(boundary) : boundary
    const ps: V[] = [place(points[0]!)]
    for (let j = 1; j < points.length; j++) {
      const a = points[j - 1]!,
        b = points[j]!
      const count = clamp(Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) * 12), 2, 48)
      p.board.spend(count * 5)
      for (let i = 1; i <= count; i++)
        ps.push(place([lerp(a[0], b[0], i / count), lerp(a[1], b[1], i / count)]))
    }
    p.measure(
      name,
      g.points.map((q) => p.world(place(q))),
    )
    if (g.fill) {
      // Clip the complete graphic against the host facets. No floating
      // skin, filled chord through the body, or paint over a cutout.
      const triangles = triangulate(boundary)
      if (p.board.capture) continue
      const print =
        g.mode === 'project'
          ? (projected ??= new SurfacePrint(p, start, -1))
          : (wrapped ??= new SurfacePrint(p, start, -1, chart!.sheets))
      const uv = boundary.map(([x, y]): V => [x, y, 0])
      if (p.want('values')) print.track(name)
      print.fill(
        name,
        triangles.map((t) => t.map((j) => uv[j]!)),
        g.fill,
        undefined,
        index + 1,
      )
      if (g.outline)
        outlines.push(() => print.line(name, close(uv), { pen: g.pen, weight: g.width }, index + 1))
    } else trace(name, ps, g.pen, g.width)
  }
  for (const draw of outlines) draw()
}
export function drawSections(p: Part, s: SectionItem) {
  if (s.type === 'patch') {
    const count = s.rails[0]!.length,
      n = s.steps
    if (s.rails.some((a) => a.length !== count)) throw Error('Use matching stations on every rail')
    if ((count - 1) * (s.rails.length - 1) * n * n > 17000) throw Error('Reduce the patch steps')
    const curve = (qs: V[]) =>
      qs.length === 2 ? sample(n, (t) => mix(qs[0]!, qs[1]!, t)) : spline(qs, n, false, s.tension)
    const rails = s.rails.map(curve),
      grid = rails[0]!.map((_, j) => curve(rails.map((row) => row[j]!)))
    p.skin('surface', grid, {
      cap: false,
      wrap: false,
      color: s.color,
      band: (i, j) =>
        s.bands.find((b) => {
          const t =
            b.direction === 'along' ? (i + 0.5) / (grid.length - 1) : (j + 0.5) / (grid[0]!.length - 1)
          return t >= b.start && t < b.end
        })?.color,
      contact: s.contact,
      crease: s.crease,
      weight: s.weight,
    })
    for (const [i, line] of rails.entries()) {
      p.guide('rail-' + i, line, 'gesture', 'bone')
      p.pin('start-' + i, line[0]!)
      p.pin('end-' + i, line[line.length - 1]!)
    }
    for (let i = 0; i < count; i++) p.guide('station-' + i, grid[i * n]!, 'forms', 'under')
    function index(pts: V[], u: number) {
      const at = u * (pts.length - 1),
        i = Math.floor(at)
      return mix(pts[i]!, pts[Math.min(i + 1, pts.length - 1)]!, at - i)
    }
    for (const u of s.seams)
      p.line(
        'seam',
        grid.map((row) => index(row, u)),
        { pen: 'thin', lift: 0.003 },
      )
    for (const u of s.contours)
      p.line(
        'section',
        grid[0]!.map((_, i) =>
          index(
            grid.map((row) => row[i]!),
            u,
          ),
        ),
        { pen: 'thin', lift: 0.003 },
      )
    p.measure('stations', { across: s.rails.length, along: count })
    return
  }
  if (s.type === 'combine') {
    const {
      domain: [a, b],
      at,
    } = twoCurve(s.side, s.top)
    const ps = sample(s.steps, (t) => at(lerp(a, b, t)))
    const plan = ps.map(([x, , z]): V => [x, 0, z]),
      side = ps.map(([x, y]): V => [x, y, 0]),
      opposite = ps.map(([x, y, z]): V => [x, y, -z])
    p.guide('plan', plan, 'gesture', 'under')
    p.guide('elevation', side, 'gesture', 'accent')
    for (let i = 0; i < ps.length; i += Math.max(1, Math.round(s.steps / 8))) {
      p.guide('projector', [plan[i]!, ps[i]!, side[i]!], 'landmarks', 'bone')
      if (s.symmetric) p.guide('cross-section', [ps[i]!, opposite[i]!], 'forms', 'under')
    }
    p.line('space-curve', ps)
    if (s.symmetric) p.line('mirror', opposite)
    if (s.bands) p.skin('ruled', [ps, opposite], { wrap: false, cap: false })
    p.measure('curve', ps.map(p.world))
    return
  }
  if (s.type === 'slice') {
    const cut: Cut = { kind: 'plane', point: s.point, normal: s.normal }
    for (const row of s.sections) p.guide('section', close(row))
    if (!s.crop) {
      sectionMesh(p, 'body', s.sections, [], { color: s.color })
      const vertices = s.sections.flat(),
        n = s.sections[0]!.length
      const faces = range((s.sections.length - 1) * n, (i) => {
        const j = Math.floor(i / n) * n + ((i + 1) % n)
        return [i, j, j + n, i + n]
      })
      const { segments } = trim(vertices, faces, cut)
      for (const l of segments) p.line('slice', l, { pen: 'accent', lift: 0.012 })
      p.measure(
        'intersection',
        segments.map((l) => l.map(p.world)),
      )
    } else sectionMesh(p, 'body', s.sections, [cut], { color: s.color })
    return
  }
  drawLoft(p, s)
}
