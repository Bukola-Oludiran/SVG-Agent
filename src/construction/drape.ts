import { z } from 'zod'
import {caughtAt,tuckStyle,tuckedSurface} from './tuck'
import { hex } from '../illustration/art'
import { type Part, type LimbSection } from './board'
import {
  type V,
  placement,
  vec,
  num,
  positive,
  add,
  mix,
  length,
  norm,
  dist,
  perpendicular,
  cross,
  sub,
  mul,
  close,
  range,
  sample,
  lerp,
  tau,
  X,
  Y,
  Z,
  clamp,
  dot,
  rad,
  turn,
} from './space'
import { oval3 } from './forms'

export const foldKinds = ['end', 'cylinder', 'u', 'pinch', 'spiral', 'zigzag', 'cape'] as const
export const drapeItem = z
  .object({
    ...placement,
    type: z.literal('drape'),
    fold: z.enum(foldKinds),
    tuck: tuckStyle.optional(),
    sockets: z
      .array(z.object({ id: placement.id, across: num.min(0).max(1), along: num.min(0).max(1) }).strict())
      .max(24)
      .default([]),
    // Localized second causes on sleeves and trouser legs.
    combine: z
      .array(
        z
          .object({
            fold: z.enum(['pinch', 'spiral', 'zigzag']),
            amount: num.min(0).max(1).default(0.5),
            from: num.min(0).max(1).default(0),
            to: num.min(0).max(1).default(1),
          })
          .strict(),
      )
      .max(4)
      .default([]),
    crown: num.min(0).max(10).default(0),
    endRadius: positive.optional(),
    hemTilt: num.min(-45).max(45).default(0),
    a: vec.default([-1.46, 1.26, 0]),
    b: vec.default([1.46, 1.26, 0]),
    elbow: vec.optional(),
    bind: z
      .object({
        figure: placement.id,
        a: z.string().max(60),
        b: z.string().max(60),
        elbow: z.string().max(60).optional(),
        fit: z.boolean().default(true),
      })
      .strict()
      .optional(),
    length: positive.default(2.4),
    radius: positive.default(0.49),
    fullness: num.min(0).max(2).default(1),
    turns: num.min(-3).max(3).default(0.56),
    wind: vec.default([0, 0, 0]),
    gravity: vec.default([0, -1, 0]),
    count: z.number().int().min(1).max(12).default(4),
    color: hex.default('#ba4b38'),
    hem: hex.optional(),
  })
  .strict()
export type Drape = z.infer<typeof drapeItem>
/** Parametric drawing constructions. The two supported corners are exact
 * constraints. Guide families have distinct causes. This is not a cloth simulator. */
export function clothSurface(s: Drape, limb: LimbSection[] = []) {
  const free=looseSurface(s,limb)
  if(!s.tuck)return free
  if(!s.elbow||s.fold!=='end'||s.crown||s.hem||s.hemTilt||s.combine.length)
    throw Error('Tuck a plain end fold at a bent leg without a second hem, crown, tilt or extra fold.')
  if(s.tuck.at===undefined)throw Error('Set tuck.at or bind the leg to a figure with a boot.')
  return tuckedSurface(free,s.tuck.at,s.tuck.side==='right'?-1:1,s.tuck.fullness,s.tuck.join)
}
function looseSurface(s: Drape, limb: LimbSection[]) {
  const { a, b, length: h, radius: r, wind, fold, fullness: f, count: n, elbow } = s
  const axis = sub(b, a),
    w = length(axis),
    gravity = norm(s.gravity)
  if (w < 1e-5) throw Error('Cloth needs distinct supports')
  const tube = fold === 'end' || fold === 'pinch' || fold === 'spiral' || fold === 'zigzag'
  if (!tube) {
    if (s.combine.length || s.hemTilt || s.endRadius !== undefined || s.crown)
      throw Error('A combined bend, end radius or tilted cuff needs a tubular fold')
    const normal = norm(cross(norm(axis), gravity))
    function sheet(u: number, v: number) {
      const middle = 4 * u * (1 - u),
        sag = fold === 'u' || fold === 'cape' ? middle * f * h * (0.28 + 0.084 * v) : 0
      let q = add(mix(a, b, u), gravity, h * v + sag)
      const freq = fold === 'cylinder' ? n : n * 0.63
      const drift = fold === 'cape' ? 0.09 * v * v * Math.cos(u * tau) : 0.014 * v
      const stripe = Math.sin((u + drift) * tau * freq)
      const flutes = fold === 'u' ? Math.sin((v + 0.064 * middle) * tau * 2.25) * middle : stripe
      const base = f * Math.min(h, w) * 0.091 * (0.64 * v + 0.35 * middle)
      const flare = (fold === 'cape' ? 0.37 : fold === 'cylinder' ? 0.08 : 0.031) * v * v
      q = add(q, axis, (u - 0.5) * flare)
      q = add(q, normal, base * flutes)
      // Carry the supported span behind the shoulder blades before the hem lifts.
      if (fold === 'cape' && length(wind) > 0.001) {
        q = add(q, norm(wind), h * (0.16 * middle * (1 - v) + 0.24 * Math.sin(v * Math.PI)))
      }
      q = add(q, wind, v * v * (1 + flutes * 0.106))
      return q
    }
    return { tube, at: sheet, axis: (v: number) => sheet(0.5, v) }
  }
  const first = elbow ? sub(elbow, a) : axis,
    last = elbow ? sub(b, elbow) : axis
  const n0 = norm(first),
    n1 = norm(last)
  if (length(add(n0, n1)) < 0.05) throw Error('Sleeve turns back on itself. Separate the two ends.')
  const middle = elbow ?? mix(a, b)
  const spine = (t: number) => {
    if (!elbow) return mix(a, b, t)
    if (t <= 0.36) return mix(a, middle, t * 2)
    if (t >= 0.64) return mix(middle, b, (t - 0.5) * 2)
    const q = (t - 0.36) / 0.28
    return mix(mix(mix(a, middle, 0.72), middle, q), mix(middle, mix(middle, b, 0.28), q), q)
  }
  // Keep the seam and badge on the same meridian of the upper arm.
  // A page-axis fallback would spin both near a horizontal reach.
  const firstAxis = perpendicular(n0, limb[0]?.across ?? (Math.abs(n0[0]) < 0.84 ? X : Z))
  const pivot = cross(n0, n1)
  const bend = length(pivot) > 1e-7
  for (const c of s.combine) if (c.to <= c.from) throw Error('End the secondary fold after its start')
  const tilt = Math.tan(s.hemTilt * rad)
  const lastRadius = s.endRadius ?? r * 0.83
  const raw = (u: number, v: number) => {
    const center = spine(v),
      d = norm(mix(n0, n1, clamp((v - 0.35) / 0.3)))
    // Parallel transport avoids twisting the seam when the elbow turns
    // through the reference direction used to place its first section.
    const x = bend
      ? turn(firstAxis, pivot, Math.acos(clamp(dot(d, n0), -1, 1)) / rad)
      : perpendicular(d, firstAxis)
    const z = cross(d, x)
    const t = tau * u
    const radial = add(mul(x, Math.cos(t)), z, Math.sin(t))
    const inward = bend ? dot(radial, cross(norm(pivot), d)) : Math.cos(t)
    const pressure = 0.12 + 0.88 * clamp(0.46 + 0.65 * inward)
    let depth = 0,
      shift = 0
    function addFold(kind: Drape['fold'], v: number, amount: number) {
      const k = v - 0.5
      const pinch =
        Math.exp(-((k / 0.182) ** 2)) * Math.cos(7 * Math.PI * k + 0.76 * Math.sin(t * 2)) * pressure
      const spiral = Math.sin((u - s.turns * v) * tau * 2)
      const zig = Math.sin((v + 0.075 * Math.cos(t + v * 6)) * tau * 3.4) * (0.12 + v * v)
      const wave =
        kind === 'spiral'
          ? spiral
          : kind === 'pinch'
            ? pinch
            : kind === 'zigzag'
              ? zig
              : 0.18 * Math.cos(t * n)
      const decay = clamp(Math.min(v, 1 - v) * 7)
      depth += wave * decay * amount
      shift +=
        (kind === 'zigzag'
          ? 0.112 * Math.cos(t + 6 * v) * v * v
          : kind === 'pinch'
            ? -0.126 * Math.sin(t * 2) * pinch
            : 0) *
        decay *
        amount
    }
    addFold(fold, v, 1)
    for (const c of s.combine)
      if (v > c.from && v < c.to) addFold(c.fold, (v - c.from) / (c.to - c.from), c.amount)
    let radius = lerp(r, lastRadius, v) * (1 + 0.156 * clamp(depth, -1.8, 1.8) * f)
    const axial = shift * r * f + lastRadius * tilt * Math.cos(t) * v ** 5
    const ray = add(center, d, axial)
    if (limb.length && elbow && bend && inward < 0 && v > 0.28 && v < 0.72) {
      // A rounded seam cuts the corner of the bone path. On the outside
      // of a bent sleeve, reserve a ball of cloth around the actual joint.
      // Solve along the fold ray after the axial shift. Leave the compressed
      // side alone so a pinch can still close.
      const delta = sub(elbow, ray)
      const along = dot(delta, radial)
      const ease = 0.43 * (r + lastRadius)
      const chord2 = ease * ease - dot(delta, delta) + along * along
      if (chord2 > 0) radius = Math.max(radius, along + Math.sqrt(chord2))
    }
    // A pinched fold may fall inside the forearm even away from the
    // elbow. Enclose each section in a ball. Overlap adjacent balls to
    // bridge tissue between stations. Use only the local branch of the
    // pose when the forearm doubles back over the biceps.
    for (const q of limb) {
      const separation = Math.abs(q.v - v)
      if (separation >= 0.16) continue
      const shell = q.radius * 1.068 * clamp((0.16 - separation) / 0.05)
      const delta = sub(q.center, ray),
        along = dot(delta, radial)
      const chord2 = shell * shell - dot(delta, delta) + along * along
      if (chord2 > 0) radius = Math.max(radius, along + Math.sqrt(chord2))
    }
    return add(oval3(center, mul(x, radius), mul(z, radius), u), d, axial)
  }
  // The inner edges of two offset tubes meet before the elbow. Beyond
  // that tangent point a simple sweep reverses along the cloth. Bridge
  // the inward rows instead and reserve a shallow valley for the fold.
  const cosine = clamp(dot(n0, n1), -1, 1)
  const tight = limb.length && bend && cosine < 0.23
  if (!tight) return { tube, at: raw, axis: spine }
  const inner = cross(norm(pivot), n0)
  const depth = norm(sub(n1, n0))
  const tangent = Math.sqrt((1 - cosine) / (1 + cosine))
  const firstZ = cross(n0, firstAxis)
  const at = (u: number, v: number) => {
    const ray = oval3([0, 0, 0], firstAxis, firstZ, u)
    const f = dot(ray, inner)
    if (f <= 0) return raw(u, v)
    const extent = tangent * lerp(r, lastRadius, 0.5) * f * 1.34
    const lo = 0.5 - 0.5 * Math.min(0.845, extent / length(first))
    const hi = 0.5 + 0.5 * Math.min(0.845, extent / length(last))
    if (v <= lo || v >= hi) return raw(u, v)
    const t = (v - lo) / (hi - lo)
    const a = raw(u, lo),
      b = raw(u, hi)
    const valley = add(mix(a, b, t), depth, -0.045 * f * Math.sin(Math.PI * t))
    return mix(raw(u, v), valley, clamp(f * 2.5) * clamp((0.23 - cosine) * 4))
  }
  return { tube, at, axis: spine }
}
export function drawDrape(p: Part, s: Drape) {
  let { a, b, elbow, tuck } = s
  let limb: LimbSection[] = []
  if (s.bind) {
    const binding = s.bind
    const controls = p.board.report.controls[binding.figure]
    if (!controls) throw Error('Put the figure before its drapery')
    const local = (world: V) => {
      const v = sub(world, p.frame.at),
        n = p.size ** 2
      return [X, Y, Z].map((axis) => p.vector(axis).reduce((sum, x, i) => sum + x * v[i]!, 0) / n) as V
    }
    const anchor = (name: string) => {
      const c = controls[name] as { world?: V } | undefined
      if (!c?.world) throw Error('Unknown cloth anchor ' + name)
      return local(c.world)
    }
    if (binding.fit && binding.elbow) {
      const key = [binding.figure, binding.a, binding.elbow, binding.b].join('/')
      const sections = p.board.limbs.get(key)
      if (sections)
        limb = sections.map((q) => ({
          v: q.v, center: local(q.center), radius: q.radius / p.size,
          ...(q.across ? {across:norm(local(add(p.frame.at,q.across)))} : {}),
        }))
    }
    a = anchor(binding.a)
    b = anchor(binding.b)
    if (binding.elbow) elbow = anchor(binding.elbow)
    if(tuck){
      const side=binding.a.startsWith('left')?'left':'right'
      if(!elbow||binding.a!==side+'Hip'||binding.elbow!==side+'Knee'||binding.b!==side+'Ankle'||(tuck.side&&tuck.side!==side))
        throw Error('Bind a tucked leg from hip to knee to ankle on the same side.')
      tuck={...tuck,side,at:tuck.at??caughtAt(anchor(side+'-leg-boot-top'),elbow,b)}
    }
  }
  const { tube, at, axis } = clothSurface({ ...s, a, b, elbow,tuck }, limb)
  for (const { id, across: u, along: v } of s.sockets) {
    const e = 0.0002
    const point = (a: number, b: number) => at(tube ? a : clamp(a), clamp(b))
    const du = sub(point(u + e, v), point(u - e, v)),
      dv = sub(point(u, v + e), point(u, v - e))
    const normal = cross(norm(du), norm(dv))
    p.socket('socket-' + id, point(u, v), du, normal)
  }
  const n = tube ? 36 : Math.max(32, s.count * 10),
    m = tuck ? 48 : s.combine.length ? 50 : 32
  const row = (v: number) => range(n + (tube ? 0 : 1), (i) => at(i / n, v))
  const stations = sample(m, (v) => v)
  if (s.hem) stations.push(0.934, 0.964)
  stations.sort((a, b) => a - b)
  const dome: V[][] = []
  if (s.crown) {
    const origin = axis(0),
      up = norm(sub(origin, axis(0.01)))
    const rim = row(0)
    for (let i = 0; i < 9; i++) {
      const t = ((i + 0.003) * Math.PI) / 18
      dome.push(rim.map((q) => add(mix(origin, q, Math.sin(t)), up, s.crown * Math.cos(t))))
    }
    p.pin('sleeve-cap', add(origin, up, s.crown))
    p.guide('shoulder-seam', close(rim), 'forms')
  }
  const tailored=s.crown&&limb[0]?.across&&s.bind&&
    p.board.sleeves.has(s.bind.figure+'/'+s.bind.a.replace(/Shoulder$/,''))&&
    !!p.board.report.controls[s.bind.figure]?.[s.bind.a.replace(/Shoulder$/,'')+'-arm-gusset']
  p.skin('cloth', [...dome, ...stations.map(row)], {
    color: s.color,
    cap: false,
    wrap: tube,
    // Use the designed armhole in place of the jagged intersections
    // between the overlapping sleeve cap, gusset and underlying cage.
    // A matching seat already supplies the upper silhouette. Its
    // intersection with each leg is internal to the same garment.
    contact: !tailored && !tuck?.join,
    weight: 1,
    band: (i) =>
      s.hem && (stations[i - dome.length] ?? 0) >= 0.934 && stations[i - dome.length]! < 0.964
        ? s.hem
        : s.color,
  })
  for (let i = 0; i < (tube ? 4 : 5); i++) p.pin('hem-' + i, at(i / 4, 1))
  if (s.fold === 'cylinder') for (let i = 1; i < s.count; i++) p.pin('support-' + i, at(i / s.count, 0))
  p.measure('construction', {
    type: s.fold,
    ...(tuck?{tuck}:{}),
    fittedSections: limb.length,
    combined: s.combine,
    hemTilt: s.hemTilt,
    supports: [p.world(a), p.world(b)],
    span: dist(a, b) * p.size,
    wind: p.vector(s.wind),
  })
  p.pin('anchor-a', a)
  p.pin('anchor-b', b)
  p.dot('anchor-a', p.plot(a), 'landmarks', 'accent', 0.012)
  p.dot('anchor-b', p.plot(b), 'landmarks', 'accent', 0.012)
  if (elbow) {
    p.pin('elbow', elbow)
    p.dot('elbow', p.plot(elbow), 'landmarks', 'accent', 0.011)
  }
  p.guide('tension', elbow ? [a, elbow, b] : [a, b], 'landmarks', 'axis')
  p.guide('cast', sample(20, axis), 'gesture', 'accent', 1.42)
  if (length(s.wind) > 0.001) p.guide('wind', [axis(0.51), add(axis(0.51), s.wind)], 'gesture', 'axis')
  for (const v of [0, 0.22, 0.5, 0.79, 1]) {
    const ps = row(v)
    p.guide('wrap', tube ? close(ps) : ps, 'forms', 'under')
  }
  const trace = (name: string, ps: V[], primary = false) => {
    p.line(name, ps, { pen: primary ? 'crease' : 'thin', weight: primary ? 1.22 : 1, lift: 0.008 })
    p.guide(name, ps, 'anatomy', 'muscle')
  }
  if(tailored){
    const sign=s.bind!.a.startsWith('left')?1:-1
    const seam=sample(56,u=>at(u,.059-.041*Math.cos(tau*u)*sign-.008*Math.sin(tau*u)))
    trace('armhole',seam,true)
  }
  if (s.fold === 'u' || s.fold === 'cape') {
    p.guide('suspension', row(0), 'gesture', 'accent')
    for (let i = 0; i < 3; i++) {
      const y = 0.09 + i * 0.248
      trace(
        'sag',
        sample(32, (t) =>
          at(lerp(0.045 + i * 0.05, 0.955 - i * 0.017, t), y * (0.84 + 0.16 * Math.sin(t * Math.PI))),
        ),
        i === 0,
      )
    }
  }
  if (s.fold === 'cylinder' || s.fold === 'cape') {
    for (let i = 0; i < s.count; i++) {
      const u = (i + 0.61) / s.count
      trace(
        'pipe',
        sample(26, (t) =>
          at(u - 0.045 * t * (s.fold === 'cape' ? 1 : 0.23), lerp(0.035, 0.81 + 0.15 * Math.sin(i * 3), t)),
        ),
      )
    }
  }
  if (s.fold === 'pinch')
    for (const k of [0, 1, 2, 3])
      trace(
        'compression',
        sample(30, (t) => at(k * 0.25 + t * 0.49, 0.38 + k * 0.086 + 0.092 * Math.cos(Math.PI * t))),
        k === 1,
      )
  if (s.fold === 'spiral')
    for (const k of [0, 0.5])
      trace(
        'twist',
        sample(66, (t) => at(k + t * s.turns + 0.074 * Math.sin(t * tau), t)),
        true,
      )
  if (s.fold === 'zigzag')
    for (let k = 0; k < 4; k++) {
      trace(
        'stack',
        sample(46, (t) =>
          at(t * 0.69 + k * 0.22, 0.466 + k * 0.143 + 0.071 * (k % 2 ? -1 : 1) * Math.cos(t * Math.PI)),
        ),
        k === 2,
      )
    }
  const rim = (v: number) => (tube ? close(row(v)) : row(v))
  if(tuck){
    const sign=tuck.side==='right'?-1:1
    const u=(a:number)=>sign===1?a:.5-a
    const crease=(id:string,fn:(t:number)=>V,weight=1)=>p.line(id,sample(28,fn),{
      lift:.004,pen:'thin',weight,load:[.05,.69,1,.86,.02]})
    crease('outseam',t=>at(u(.021+.034*Math.sin(t*Math.PI)),.211+t*.664),.874)
    crease('dart',t=>at(u(.107+.097*t),.601-.296*t+.04*t*t),1.06)
    crease('inside',t=>at(u(.46-.124*t),.569+.223*t-.024*t*t))
    for(const v of [.224,.782])crease('break',t=>at(u(v-.174+.214*t),.813+.082*t-.031*Math.sin(Math.PI*t)),1.24)
    crease('gather',t=>at(u(.31+.147*t),.884-.053*Math.sin(t*Math.PI)-.013*t))
  }else trace('hem', rim(0.956), true)
  if (s.hem) trace('hem-return', rim(0.934))
  for (const c of s.combine) {
    const on = (u: number, v: number) => at(u, lerp(c.from, c.to, v))
    if (c.amount < 0.01) continue
    if (c.fold === 'spiral') {
      for (const k of [0, 0.5])
        trace(
          'second-twist',
          sample(40, (t) => on(k + t * s.turns + 0.06 * Math.sin(t * tau), lerp(0.05, 0.94, t))),
        )
    } else
      for (const k of [0, 1, 2])
        trace(
          'second-compression',
          sample(20, (t) => on(k * 0.28 + t * 0.43, 0.36 + k * 0.166 + 0.079 * Math.cos(Math.PI * t))),
        )
  }
}
