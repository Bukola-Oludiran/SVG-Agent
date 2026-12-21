import { matchItem, registerUnderlay } from './registration'
import { flatOutline } from './contour'
import { divisionGuide } from './layout'
import { z } from 'zod'
import {
  type V,
  type P,
  placement,
  vec,
  xy,
  positive,
  num,
  sample,
  add,
  sub,
  norm,
  mul,
  spline,
  lerp2,
  distance2,
  mirror,
  hinge,
  clamp,
  close,
  tau,
  rad,
  X,
  Y,
  Z,
  O,
} from './space'
import { type Part } from './board'
import {
  ellipseInSquare,
  planeMap,
  divideRectangle,
  brewer,
  station,
  planeSquare,
  transferHeight,
  type Quad,
} from './draft'
import { oval3, planeAxes, rod, ellipsoid, mass, box, roundCorners, sweep, ring } from './forms'
import { hex } from '../illustration/art'

const natural = z.number().int().min(1).max(96)
const dims = z.tuple([positive, positive, positive])
const quad = z.tuple([xy, xy, xy, xy])
const line = z.tuple([xy, xy])
const sheet = { id: placement.id }
export const gridItem = z
  .object({
    ...placement,
    type: z.literal('grid'),
    cell: positive.default(1),
    columns: natural.default(8),
    rows: natural.default(6),
    heights: z.array(num).max(12).default([]),
    diagonals: z.boolean().default(true),
    horizon: z.boolean().default(true),
    fade: z.boolean().default(true),
  })
  .strict()
export const divideItem = z
  .object({
    ...sheet,
    type: z.literal('divide'),
    corners: quad,
    cols: natural.default(5),
    rows: natural.default(2),
    witness: z.boolean().default(false),
    repeat: natural.max(12).default(1),
    circle: z.boolean().default(false),
    curve: z.array(xy).min(2).max(64).optional(),
    seam: num.default(0.5),
  })
  .strict()
export const brewerItem = z
  .object({
    ...sheet,
    type: z.literal('brewer'),
    front: line,
    right: line,
    leftBase: xy,
    count: natural.default(6),
  })
  .strict()
export const measureItem = z
  .object({
    ...sheet,
    type: z.literal('measure'),
    base: xy,
    top: xy,
    to: xy,
    ground: vec.default([0, 0, 0]),
    up: vec.default([0, 1, 0]),
    square: z.enum(['left', 'right', 'none']).default('none'),
  })
  .strict()
export const mirrorItem = z
  .object({
    ...placement,
    type: z.literal('mirror'),
    points: z.array(vec).min(2).max(128),
    origin: vec.default([0, 0, 0]),
    normal: vec.default([1, 0, 0]),
    smooth: z.boolean().default(true),
    closed: z.boolean().default(false),
    bridge: z.boolean().default(false),
  })
  .strict()
export const hingeItem = z
  .object({
    ...placement,
    type: z.literal('hinge'),
    axis: vec.default([0, 1, 0]),
    origin: vec.default([0, 0, 0]),
    points: z.array(vec).min(2).max(80),
    angle: num.default(-60),
    closed: z.boolean().default(true),
    color: hex.default('#dd9955'),
  })
  .strict()
export const circleItem = z
  .object({
    ...placement,
    type: z.literal('circle'),
    normal: vec.default([0, 0, 1]),
    radius: positive.default(1),
    offsets: z.array(num).min(1).max(20).default([0]),
    spokes: z.number().int().min(0).max(100).default(0),
    start: num.default(0),
    cube: z.boolean().default(false),
  })
  .strict()
export const spiralItem = z
  .object({
    ...placement,
    type: z.literal('spiral'),
    axis: vec.default([0, 1, 0]),
    radius: positive.default(1.6),
    inner: positive.default(0.33),
    height: num.default(3),
    turns: num.min(-6).max(6).default(1),
    steps: natural.default(16),
    stairs: z.boolean().default(true),
    color: hex.default('#a8bfc3'),
  })
  .strict()
export const solidItem = z
  .object({
    ...placement,
    type: z.literal('solid'),
    shape: z.enum(['sphere', 'box', 'cylinder', 'cone', 'ellipsoid', 'rounded-box']),
    size: dims.default([2, 2, 2]),
    color: hex.default('#c3cac3'),
    facets: z.number().int().min(6).max(84).default(32),
    explode: vec.optional(),
  })
  .strict()
export const strokeItem = z
  .object({
    ...placement,
    type: z.literal('stroke'),
    points: z.array(vec).min(2).max(240),
    path: z.enum(['polyline', 'spline', 'fillet']).default('spline'),
    closed: z.boolean().default(false),
    radius: positive.default(0.2),
    fill: hex.optional(),
    outline: z.boolean().default(true),
    steps: z.number().int().min(2).max(16).default(8),
    tension: num.min(0).max(1.5).default(1),
    thickness: num.min(0).max(4).default(0),
    color: hex.optional(),
    pen: z
      .enum(['line', 'thin', 'rim', 'crease', 'accent', 'light', 'axis', 'under', 'dark', 'shine'])
      .default('line'),
    width: positive.max(10).default(1),
    reverseOnInk: z.boolean().optional(),
    load: z.array(num.min(0).max(3)).min(2).max(48).refine(a=>a.some(x=>x>0),'Change at least one pressure value above zero').optional(),
    layer: z.enum(['gesture', 'landmarks', 'forms', 'anatomy', 'ink']).default('ink'),
    through: z.boolean().default(false),
  })
  .strict()
export const drillItem = z
  .object({
    ...sheet,
    type: z.literal('drill'),
    mode: z.enum(['line', 'parallel', 'curve', 'ellipse', 'wrap']),
    anchors: z.array(xy).min(2).max(24),
    count: natural.max(18).default(1),
    spacing: num.default(0.1),
    degree: num.min(0.1).max(90).default(35),
    attempt: z.array(xy).min(2).max(800).optional(),
  })
  .strict()

export const drafting = [
  gridItem,
  divideItem,
  brewerItem,
  matchItem,
  measureItem,
  mirrorItem,
  hingeItem,
  circleItem,
  spiralItem,
  solidItem,
  strokeItem,
  drillItem,
] as const
export type Drafting = z.infer<(typeof drafting)[number]>

export function drawGrid(p: Part, s: z.infer<typeof gridItem>) {
  const { columns, rows, cell, heights, diagonals, horizon, fade } = s,
    w = (columns * cell) / 2,
    d = (rows * cell) / 2
  const info = station(p.cam, p.vector(X), p.vector(Z))
  p.measure('station', info)
  const grid = (a: V, b: V, axis: boolean) => {
    const pen = axis ? 'axis' : fade ? 'under' : 'thin'
    p.guide('grid', [a, b], 'forms', pen)
    p.line('grid', [a, b], { pen, lift: 0.002, weight: axis ? 1.2 : 0.84 })
  }
  for (let i = 0; i <= columns; i++) grid([-w + i * cell, 0, -d], [-w + i * cell, 0, d], 2 * i === columns)
  for (let j = 0; j <= rows; j++) grid([-w, 0, -d + j * cell], [w, 0, -d + j * cell], 2 * j === rows)
  if (diagonals) {
    const run = Math.min(rows, columns) * cell
    for (const sign of [-1, 1])
      p.guide(
        'diagonal',
        [
          [-w, 0, -d * sign],
          [run - w, 0, (run - d) * sign],
        ],
        'landmarks',
        'bone',
      )
  }
  const corners: V[] = [
    [-w, 0, -d],
    [w, 0, -d],
    [w, 0, d],
    [-w, 0, d],
  ]
  for (const h of heights) {
    const top = corners.map((a) => add(a, Y, h))
    for (let i = 0; i < 4; i++) p.guide('upright', [corners[i]!, top[i]!], 'landmarks', 'under')
    p.guide('level', close(top), 'landmarks', 'bone')
  }
  if (horizon && !p.cam.ortho && !p.cam.curved) {
    const [a, b] = info.axes
    const f = a?.kind === 'finite' ? a : b?.kind === 'finite' ? b : null
    const g = a === f ? b : a
    if (f && g && g.kind === 'finite') p.ray('horizon', f.point, g.point, 'landmarks', 'axis')
    if (f && g?.kind === 'parallel')
      p.ray(
        'horizon',
        f.point,
        [f.point[0] + g.direction[0], f.point[1] + g.direction[1]],
        'landmarks',
        'axis',
      )
    for (const vp of [...info.axes, ...info.diagonals])
      if (vp.kind === 'finite' && vp.point.every((x) => Math.abs(x) < 1))
        p.dot('vp', vp.point, 'landmarks', 'accent')
  }
  p.pin('origin', O)
}
function conic(p: Part, q: Quad, id: string) {
  const { at, ...info } = ellipseInSquare(q)
  p.measure(id, info)
  p.page(id + '-circle', sample(96, at))
  p.page(id + '-major', info.majorAxis, { layer: 'forms', pen: 'under' })
  p.page(id + '-minor', info.minorAxis, { layer: 'landmarks', pen: 'axis' })
  p.dot(id + '-hub', info.hub, 'landmarks', 'accent')
  p.dot(id + '-ellipse-center', info.center, 'forms', 'bone', 0.004)
  for (const a of info.touch) p.dot(id + '-tangent', a, 'landmarks', 'bone', 0.005)
}
function drawCircle(p: Part, s: z.infer<typeof circleItem>) {
  const n = norm(s.normal),
    [u, v] = planeAxes(n),
    r = s.radius,
    a = mul(u, r),
    b = mul(v, r)
  function circle(id: string, c: V, x: V, y: V) {
    const q: Quad = [
      p.plot(sub(sub(c, x), y)),
      p.plot(sub(add(c, x), y)),
      p.plot(add(add(c, x), y)),
      p.plot(add(sub(c, x), y)),
    ]
    p.guide(
      id + '-square',
      close([sub(sub(c, x), y), sub(add(c, x), y), add(add(c, x), y), add(sub(c, x), y)]),
    )
    if (p.board.capture) p.board.capture.push(...ring(c, x, y, 80).map(p.world))
    const area = Math.abs(
      (q[1][0] - q[0][0]) * (q[3][1] - q[0][1]) - (q[1][1] - q[0][1]) * (q[3][0] - q[0][0]),
    )
    if (!p.cam.curved && area > 1e-10) conic(p, q, id)
    else {
      p.line(id, close(ring(c, x, y, 80)))
      p.measure(id, { mode: p.cam.curved ? 'sampled' : 'edge-on', hub: p.plot(c) })
    }
    for (let i = 0; i < s.spokes; i++) {
      const rim = oval3(c, x, y, s.start / 360 + i / s.spokes)
      p.line('spoke', [c, rim], { pen: 'thin' })
      p.guide('division', [c, rim], 'forms', 'bone')
    }
  }
  const offsets = s.cube ? [-r, r] : s.offsets
  for (const [i, offset] of offsets.entries()) circle('disc-' + i, mul(n, offset), a, b)
  p.guide('normal', [mul(n, Math.min(...offsets) - r), mul(n, Math.max(...offsets) + r)], 'landmarks', 'bone')
  if (s.cube) {
    for (const sign of [-1, 1]) {
      circle('side-' + (sign < 0 ? 'a' : 'b'), mul(a, sign), mul(n, r), b)
      circle('top-' + (sign < 0 ? 'a' : 'b'), mul(b, sign), a, mul(n, r))
    }
    for (const pt of [add(a, b), sub(a, b), sub(b, a), mul(add(a, b), -1)])
      p.guide('depth', [add(pt, n, -r), add(pt, n, r)], 'forms', 'under')
  }
}

/** Sampled Hausdorff error in page units. The two directions penalize
 * overshoots and missing parts separately, independent of tracing speed. */
export function strokeCheck(target: P[], attempt: P[]) {
  if ([target, attempt].some((ps) => ps.length < 2 || ps.some(([x, y]) => !Number.isFinite(x + y))))
    throw Error('Each stroke needs at least two finite samples')
  if (target.length * attempt.length > 1500000) throw Error('Reduce stroke samples before comparison')
  function measure(a: P[], b: P[]) {
    let worst = 0,
      sum = 0,
      at: P = a[0]!
    for (const p of a) {
      let best = Infinity
      for (let i = 1; i < b.length; i++) {
        const u = b[i - 1]!,
          v = b[i]!,
          x = v[0] - u[0],
          y = v[1] - u[1]
        const t = clamp(((p[0] - u[0]) * x + (p[1] - u[1]) * y) / (x * x + y * y || 1))
        best = Math.min(best, distance2(p, lerp2(u, v, t)))
      }
      if (best > worst) {
        worst = best
        at = p
      }
      sum += best * best
    }
    return { worst, at, rms: Math.sqrt(sum / a.length) }
  }
  return {
    departure: measure(attempt, target),
    gap: measure(target, attempt),
    closure: distance2(attempt[0]!, attempt[attempt.length - 1]!),
  }
}
function drill(p: Part, s: z.infer<typeof drillItem>) {
  const { anchors, degree, mode } = s,
    a = anchors[0]!,
    b = anchors[1]!,
    d = distance2(a, b)
  if (d < 1e-6) throw Error('Use two distinct anchors')
  const x = (b[0] - a[0]) / d,
    y = (b[1] - a[1]) / d,
    m = lerp2(a, b, 0.5)
  const pos = (u: number, v: number): P => [m[0] + u * x - y * v, m[1] + u * y + x * v]
  let target: P[]
  if (mode === 'ellipse') {
    const r = d / 2 / Math.sin(degree * rad)
    target = sample(96, (t) => pos(d * 0.5 * Math.cos(t * tau), r * Math.sin(t * tau)))
    p.page('major', [pos(0, -r), pos(0, r)], { layer: 'landmarks', pen: 'under' })
    p.measure('ellipse', { minor: d / 2, major: r, degree })
  } else if (mode === 'curve') {
    target = spline(
      anchors.map(([x, y]) => [x, y, 0]),
      16,
    ).map(([x, y]) => [x, y])
  } else if (mode === 'wrap')
    target = sample(128, (t) =>
      pos((t - 0.5) * d + 0.039 * Math.cos(t * tau * 5), 0.15 * Math.sin(t * tau * 5)),
    )
  else target = sample(32, (t) => lerp2(a, b, t))
  for (let i = 0; i < s.count; i++) {
    const line = target.map(([u, v]): P => [u - i * y * s.spacing, v + i * x * s.spacing])
    p.page('ideal', line, { pen: 'under', layer: 'forms' })
    if (!s.attempt || i) p.page('stroke', line, { pen: i ? 'thin' : 'line' })
  }
  if (s.attempt) {
    const check = strokeCheck(target, s.attempt)
    p.page('attempt', s.attempt)
    p.dot('departure', check.departure.at, 'landmarks', 'accent', 0.01)
    p.dot('gap', check.gap.at, 'landmarks', 'bone', 0.01)
    p.measure('error', check)
  }
  for (const pt of anchors) p.dot('point', pt, 'landmarks', 'bone')
  p.page('axis', [a, b], { layer: 'landmarks', pen: 'axis' })
}
export function drawDraft(p: Part, s: Drafting) {
  switch (s.type) {
    case 'grid':
      return drawGrid(p, s)
    case 'drill':
      return drill(p, s)
    case 'circle':
      return drawCircle(p, s)
    case 'divide': {
      const result = divideRectangle(s.corners, s.cols, s.rows, s.repeat)
      p.measure('division', result)
      const { map } = planeMap(s.corners)
      for (const l of [...result.across, ...result.up]) p.page('divider', l, { pen: 'thin' })
      for (let i = 0; i < s.repeat; i++) {
        const corners: Quad = [map([i, 0]), map([i + 1, 0]), map([i + 1, 1]), map([i, 1])]
        if (s.witness)
          for (const l of divisionGuide([i, 0], [i + 1, 0], s.cols, 0.38))
            p.page('equal-step', l.map(map), { layer: 'forms', pen: 'accent' })
        if (s.circle) conic(p, corners, 'disc-' + i)
        const a = corners[0],
          b = corners[1],
          c = corners[2],
          d = corners[3]
        p.page('diag', [a, c], { layer: 'landmarks', pen: 'axis' })
        p.page('diag', [b, d], { layer: 'landmarks', pen: 'axis' })
        p.dot('center', map([i + 0.5, 0.5]))
        if (s.curve) {
          const curve = spline(s.curve.map(([x, y]) => [x, y, 0]))
          p.page(
            'original',
            curve.map(([x, y]) => map([i + x, y])),
          )
          p.page(
            'copy',
            curve.map(([x, y]) => map([i + 2 * s.seam - x, y])),
            { pen: 'accent' },
          )
          for (const [x, y] of s.curve) {
            const a = map([i + x, y]),
              b = map([i + 2 * s.seam - x, y])
            p.page('ordinate', [a, b], { layer: 'forms', pen: 'under' })
            p.dot('transfer', b)
          }
        }
      }
      return
    }
    case 'brewer': {
      const g = brewer(s.front, s.right, s.leftBase, s.count)
      p.measure('brewer', g)
      for (const [a, b, c] of g.rays) p.page('fan', [a, b, c], { pen: 'thin' })
      for (const l of [g.left, g.front, g.right]) p.page('staff', l)
      p.page('rectangle', [g.left[0], g.right[0], g.right[1], g.left[1], g.left[0]], {
        layer: 'forms',
        pen: 'under',
      })
      p.page(
        'eye-level',
        [
          [-1, g.horizon],
          [1, g.horizon],
        ],
        { pen: 'axis', layer: 'landmarks' },
      )
      return
    }
    case 'underlay': {
      const m = registerUnderlay(s)
      p.measure('match', m)
      for (const a of [...s.familyX, ...s.familyZ]) {
        p.ray('extension', ...a, 'forms')
        p.page('evidence', a)
      }
      if (s.reference) {
        p.page('scale', s.reference.image, { pen: 'accent', weight: 1.2 })
        for (const q of s.reference.image) p.dot('anchor', q, 'landmarks', 'accent', 0.009)
      }
      for (const v of s.verify) p.page('independent', v.line, { pen: 'bone', weight: 1.4 })
      p.ray('horizon', ...m.horizon, 'ink', 'axis')
      p.dot('principal', s.principal)
      return
    }
    case 'measure': {
      const result = transferHeight(p.cam, s.base, s.top, s.to, s.ground, s.up)
      p.measure('transfer', result)
      p.page('reference', [s.base, s.top])
      p.page('copy', [s.to, result.point], { pen: 'accent' })
      for (const pair of [
        [s.base, s.to],
        [s.top, result.point],
      ])
        p.page('height', pair, { layer: 'landmarks', pen: 'axis' })
      if (s.square !== 'none') {
        const q = planeSquare(p.cam, s.base, s.to, s.ground, s.up, s.square === 'left' ? 1 : -1)
        p.page('square', close(q))
        p.measure('square', q)
      }
      return
    }
    case 'solid': {
      const q = s.explode ? p.child('offset', s.explode) : p
      if (s.explode) p.guide('assembly', [O, s.explode], 'landmarks', 'axis')
      const [w, h, d] = s.size,
        r = mul(s.size, 0.5),
        o = { color: s.color }
      if (s.shape === 'box') box(q, 'box', O, s.size, o)
      else if (s.shape === 'cone' || s.shape === 'cylinder') {
        const n = s.facets
        if (Math.abs(w - d) < 1e-8)
          rod(q, 'column', [0, -h / 2, 0], [0, h / 2, 0], w / 2, s.shape === 'cone' ? 0.0001 : w / 2, o, n)
        else {
          const ends = [
            ring([0, -h / 2, 0], mul(X, w / 2), mul(Z, d / 2), n),
            ring(
              [0, h / 2, 0],
              mul(X, s.shape === 'cone' ? 0.0001 : w / 2),
              mul(Z, s.shape === 'cone' ? 0.0001 : d / 2),
              n,
            ),
          ]
          q.skin('column', ends, { ...o, crease: 55 })
          for (const e of ends) q.guide('cap', close(e))
        }
      } else {
        const size: V = s.shape === 'sphere' ? [w / 2, w / 2, w / 2] : r
        ellipsoid(q, 'mass', O, size, o, O, s.facets, s.shape === 'rounded-box' ? 0.29 : 1)
        mass(q, 'mass', O, size)
      }
      q.pin('center', O)
      return
    }
    case 'stroke': {
      if(s.load&&(s.closed||s.thickness||s.layer!=='ink'))throw Error('Set brush pressure on an open ink stroke with zero pipe thickness.')
      const ps =
        s.path === 'spline'
          ? spline(s.points, s.steps, s.closed, s.tension)
          : s.path === 'fillet'
            ? roundCorners(s.points, s.radius, s.closed, 12)
            : s.points
      const pts = s.closed && s.path !== 'spline' ? close(ps) : ps
      if (s.fill) {
        if (!s.closed || s.thickness || s.through || s.layer !== 'ink')
          throw Error('Use a closed ink stroke with zero thickness and normal depth for a fill')
        p.board.spend((pts.length * pts.length) / 9)
        const fill = flatOutline(pts)
        p.mesh('fill', fill.points, fill.faces, { color: s.fill, pen: false, smooth: false })
        p.measure('fill', { normal: norm(p.vector(fill.normal)), triangles: fill.faces.length })
      } else if (!s.outline) throw Error('A stroke needs a fill or an outline')
      if (s.thickness > 0)
        sweep(p, 'pipe', pts, () => [s.thickness, s.thickness], { color: s.color ?? '#c4b8ae' })
      else if (s.outline || !p.want('values'))
        p.line('stroke', pts, {
          pen: s.reverseOnInk && p.board.options.spot?.pass === 'finish' ? 'shine' : s.pen,
          pigment: s.color,
          load: s.load,
          layer: s.layer,
          weight: s.width,
          through: s.through,
        })
      if (s.layer !== 'landmarks') p.guide('anchors', s.points, 'landmarks', 'ghost')
      p.measure('curve', pts.map(p.world))
      return
    }
    case 'mirror': {
      const q = s.points.map((a) => mirror(a, s.origin, s.normal))
      const join = (pts: V[]) => (s.smooth ? spline(pts, 8, s.closed) : s.closed ? close(pts) : pts)
      const a = join(s.points),
        b = join(q)
      if (s.bridge) p.skin('bridge', [a, b], { cap: false, wrap: false, color: '#d2cbbd' })
      p.line('left', a, { lift: 0.003 })
      p.line('right', b, { pen: 'accent', lift: 0.003 })
      for (let i = 0; i < q.length; i++) p.guide('transfer', [s.points[i]!, q[i]!], 'forms', 'under')
      p.guide('seam', join(s.points.map((pt, i) => mul(add(pt, q[i]!), 0.5))), 'landmarks', 'axis')
      p.measure('copy', q.map(p.world))
      return
    }
    case 'hinge': {
      const transform = (a: V, t: number) => hinge(a, s.origin, s.axis, t * s.angle)
      const q = s.points.map((a) => transform(a, 1))
      const ps = s.closed ? close(q) : q
      if (s.closed && q.length >= 3) p.mesh('panel', q, [q.map((_, i) => i)], { color: s.color })
      else p.line('open', ps)
      p.guide('shut', s.closed ? close(s.points) : s.points, 'forms', 'under')
      for (const a of s.points)
        p.guide(
          'orbit',
          sample(48, (t) => transform(a, t)),
          'landmarks',
          'axis',
        )
      p.measure('open', q.map(p.world))
      return
    }
    case 'spiral': {
      if (s.inner >= s.radius || Math.abs(s.turns) < 0.001)
        throw Error('Use a smaller inner radius and a nonzero turn')
      const n = norm(s.axis),
        [u, v] = planeAxes(n)
      const at = (t: number, level: number, r: number) =>
        oval3(mul(n, s.height * (level - 0.5)), mul(u, r), mul(v, r), s.turns * t)
      const helix = sample(s.steps * 6, (t) => at(t, t, s.radius))
      p.guide('helix', helix, 'forms')
      if (!s.stairs) p.line('spiral', helix)
      const anchors: V[] = []
      for (let i = 0; i < s.steps; i++) {
        const t = i / s.steps,
          end = (i + 1) / s.steps
        const pts = [at(t, t, s.inner), at(t, t, s.radius), at(end, t, s.radius), at(end, t, s.inner)]
        if (s.stairs)
          p.skin('step-' + i, [pts, pts.map((a) => add(a, n, -0.06))], { color: s.color, crease: 32 })
        p.guide('rise', [at(t, 0, s.radius), pts[1]!], 'landmarks', 'under')
        anchors.push(pts[1]!)
      }
      p.measure('stations', anchors.map(p.world))
      return
    }
  }
}
