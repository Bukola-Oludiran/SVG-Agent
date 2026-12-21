import { loadedStrokes } from './brush'
import { type PathCmd, type Shape } from '../ir/types'
import { M, L, Z, path } from '../illustration/art'
import { type P, type V, add, dot, norm, length, mul, clamp, lerp2, distance2, det } from './space'
import type { Settings, Pen, Mark } from './board'
import type { Face } from './visibility'

type Profile = {
  paper: string
  ink: string
  under: string
  accent: string
  size: number
  pressure: number
  grain: number
  steps: number
  lift: number
}
// The profiles change mark construction as well as swatches. Grain is
// deterministic and confined to drawing paths. Drafting witnesses stay exact.
export const profiles: Record<Settings['medium'], Profile> = {
  digital: {
    paper: '#fffdf7',
    ink: '#202536',
    under: '#6ba0b4',
    accent: '#d34b2f',
    size: 1,
    pressure: 0.28,
    grain: 0,
    steps: 8,
    lift: 0.94,
  },
  ballpoint: {
    paper: '#fffdf6',
    ink: '#1f3861',
    under: '#8a9ac0',
    accent: '#9d3431',
    size: 0.78,
    pressure: 0.42,
    grain: 0.12,
    steps: 5,
    lift: 0.55,
  },
  'marker-ballpoint': {
    paper: '#fff9eb',
    ink: '#2b334e',
    under: '#81a2c5',
    accent: '#d85f2a',
    size: 0.88,
    pressure: 0.46,
    grain: 0.08,
    steps: 4,
    lift: 0.65,
  },
  graphite: {
    paper: '#f3f1eb',
    ink: '#383837',
    under: '#98968c',
    accent: '#816155',
    size: 1.08,
    pressure: 0.68,
    grain: 0.32,
    steps: 11,
    lift: 0.58,
  },
  'colored-pencil': {
    paper: '#f9f1dc',
    ink: '#612831',
    under: '#df8956',
    accent: '#b44426',
    size: 1.02,
    pressure: 0.55,
    grain: 0.23,
    steps: 7,
    lift: 0.48,
  },
  newsprint: {
    paper: '#e7dfce',
    ink: '#211e1c',
    under: '#948676',
    accent: '#a0432e',
    size: 0.73,
    pressure: 0,
    grain: 0,
    steps: 4,
    lift: 0.3,
  },
  'marker-pen': {
    paper: '#fffdf9',
    ink: '#171916',
    under: '#7ab3c7',
    accent: '#d34423',
    size: 0.82,
    pressure: 0,
    grain: 0,
    steps: 3,
    lift: 0.6,
  },
  'blue-brush': {
    paper: '#fafdff',
    ink: '#102032',
    under: '#60c4ed',
    accent: '#e65630',
    size: 1.22,
    pressure: 0.92,
    grain: 0,
    steps: 4,
    lift: 0.88,
  },
  brush: {
    paper: '#fffdf6',
    ink: '#151419',
    under: '#94a2a6',
    accent: '#c64024',
    size: 1.4,
    pressure: 1,
    grain: 0,
    steps: 3,
    lift: 0.62,
  },
  'marker-gouache': {
    paper: '#e6e4df',
    ink: '#222a32',
    under: '#7696ab',
    accent: '#d74f22',
    size: 0.96,
    pressure: 0.28,
    grain: 0,
    steps: 5,
    lift: 1,
  },
  gouache: {
    paper: '#dbccae',
    ink: '#382625',
    under: '#978473',
    accent: '#c5412a',
    size: 0.62,
    pressure: 0.85,
    grain: 0.15,
    steps: 6,
    lift: 1,
  },
  toned: {
    paper: '#b5a993',
    ink: '#262120',
    under: '#726452',
    accent: '#9d301a',
    size: 1.04,
    pressure: 0.5,
    grain: 0.16,
    steps: 6,
    lift: 1,
  },
}
const colors = (a: string) => [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16))
export function blend(a: string, b: string, t: number) {
  const x = colors(a),
    y = colors(b)
  return (
    '#' +
    x
      .map((v, i) =>
        Math.round(v * (1 - clamp(t)) + y[i]! * clamp(t))
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
export function palette(o: Settings) {
  const profile = profiles[o.medium]
  return {
    ...profile,
    ink: o.ink ?? profile.ink,
    accent: o.accent ?? profile.accent,
    paper: o.paper ?? profile.paper,
  }
}
const weights: Record<Pen, number> = {
  line: 1,
  thin: 0.54,
  rim: 1.52,
  crease: 0.85,
  accent: 1.08,
  light: 0.68,
  axis: 0.71,
  bone: 0.91,
  muscle: 0.85,
  under: 0.63,
  ghost: 0.56,
  dark: 2,
  shine: 1.08,
}
function pigment(p: Profile, pen: Pen) {
  const paper = p.paper === 'none' ? '#fffdf6' : p.paper
  switch (pen) {
    case 'light':
      return blend(p.ink, paper, 0.38)
    case 'ghost':
      return blend(p.under, paper, 0.47)
    case 'under':
      return p.under
    case 'axis':
    case 'accent':
      return p.accent
    case 'muscle':
      return blend(p.accent, p.ink, 0.28)
    case 'bone':
      return blend(p.under, p.ink, 0.56)
    case 'shine':
      return '#ffffff'
    default:
      return p.ink
  }
}
export function condition(normal: V, key: V, eye: V, contact = false) {
  const n = norm(normal),
    l = norm(key),
    v = norm(eye),
    half = add(l, v),
    inc = dot(l, n)
  if (contact) return 'accent'
  if (inc > 0.28 && length(half) > 1e-9 && dot(norm(half), n) > 0.983) return 'highlight'
  if (inc > 0.72) return 'crest'
  if (inc > 0.045) return 'halftone'
  if (inc > -0.21) return 'core'
  if (dot(n, [0, -1, 0]) > 0.4) return 'reflected'
  return 'shadow'
}
export function shade(f: Face, o: Settings, p: Profile, world: V, eye: V) {
  if (o.light.mode === 'flat') return f.paint
  const light = norm(o.light.direction),
    d = dot(light, f.normal),
    k = o.light.contrast
  const contact = o.light.floor !== undefined && Math.abs(world[1] - o.light.floor) < 0.022
  const c = condition(f.normal, light, eye, contact)
  let t =
    o.light.mode === 'planes'
      ? d < 0.06
        ? -0.65
        : d < 0.65
          ? -0.1
          : 0.21
      : c === 'highlight'
        ? p.lift
        : c === 'crest'
          ? 0.28
          : c === 'halftone'
            ? -0.4 + 0.86 * d
            : c === 'core'
              ? -0.87
              : c === 'shadow'
                ? -0.68
                : c === 'accent'
                  ? -0.99
                  : -0.48
  t = Math.round(t * p.steps) / p.steps
  return blend(f.paint, t < 0 ? p.ink : '#ffffff', Math.abs(t) * k)
}
export const commands = (ps: P[], closed = false): PathCmd[] => [
  M(...ps[0]!),
  ...ps.slice(1).map((p) => L(...p)),
  ...(closed ? [Z] : []),
]
/** A pressure ribbon follows arc length, so sampling density doesn't change the pen. */
export function pressureRibbon(ps: P[], width: number, pressure: number, grain: number, seed: number): P[] {
  const pts: P[] = [ps[0]!]
  for (const q of ps.slice(1)) {
    const a = pts[pts.length - 1]!,
      n = clamp(Math.ceil(distance2(a, q) / (grain ? 0.009 : 0.042)), 1, 120)
    for (let i = 1; i <= n; i++) pts.push(lerp2(a, q, i / n))
  }
  const ds = [0]
  for (let i = 1; i < pts.length; i++) ds.push(ds[i - 1]! + distance2(pts[i]!, pts[i - 1]!))
  const full = ds[ds.length - 1]!
  const side = (s: number) =>
    pts.map(([x, y], i): P => {
      const a = pts[Math.max(0, i - 1)]!,
        b = pts[Math.min(pts.length - 1, i + 1)]!
      const dx = b[0] - a[0],
        dy = b[1] - a[1],
        len = Math.hypot(dx, dy) || 1
      const t = ds[i]! / (full || 1),
        envelope = Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.55)
      const variation = Math.sin((i + seed + 2) * 131.544 + s * 1.344)
      const w =
        (s * width * 0.5 * Math.max(0.05, 1 + pressure * (1.34 * envelope - 0.89) + grain * variation)) / len
      return [x - dy * w, y + dx * w]
    })
  return [...side(1), ...side(-1).reverse()]
}
export function makeStroke(id: string, m: Mark, runs: P[][], o: Settings, p: Profile): Shape {
  const color = m.pigment && o.layers.includes('values') ? m.pigment : pigment(p, m.pen)
  const guide = !['ink', 'values'].includes(m.layer)
  const width = 0.0032 * weights[m.pen] * m.weight * o.weight * (guide ? 1 : p.size)
  if(m.load){
    const source=m.page??m.space!.map(q=>q.p)
    const strokes=loadedStrokes(source,runs,width,m.load)
    const out=path(id,strokes.flatMap(q=>commands(q,true)),color)
    out.brushOutline=true
    return out
  }
  const brush =
    !guide &&
    !m.fill &&
    p.pressure > 0 &&
    m.pen !== 'ghost' &&
    m.pen !== 'light' &&
    runs.every((ps) => {
      const d = distance2(ps[0]!, ps[ps.length - 1]!)
      return d > width * 5 && (ps.length > 2 || p.pressure > 0.5)
    })
  const cmds: PathCmd[] = []
  for (const ps of runs) {
    const input = brush ? pressureRibbon(ps, width, p.pressure, p.grain, id.length) : ps
    cmds.push(...commands(input, !!m.fill || brush))
  }
  const fill = m.fill === 'pen' || brush ? color : (m.fill ?? 'none')
  const s = path(id, cmds, fill, brush || m.fill ? 'none' : color, width)
  if (brush) s.brushOutline = true
  if (m.pen === 'axis' || m.pen === 'ghost') s.paint!.strokeDasharray = [0.019, 0.011]
  if (guide && m.pen !== 'accent') s.paint!.opacity = m.pen === 'under' ? 0.78 : 0.92
  return s
}
export function oriented(poly: P[]) {
  let a = 0
  for (let i = 2; i < poly.length; i++) a += det(poly[0]!, poly[i - 1]!, poly[i]!)
  return a < 0 ? poly.slice().reverse() : poly
}
export const castPoint = (point: V, light: V, floor: number): V => {
  if (light[1] <= 0.00001) throw Error('Use a light above the ground to cast a floor shadow')
  return add(point, mul(light, (floor - point[1]) / light[1]))
}

/** Piecewise linear isolines on the visible part of a facet. Each band
 * becomes an editable, solid-color path. Preserve abrupt changes at corners. */
export function toneBands(
  f: Face,
  o: Settings,
  p: Profile,
  vs: V[],
  eye: (q: V) => V,
  polys: P[][],
  clip: (poly: P[], plane: V) => P[],
) {
  const mid = mul(add(add(vs[0]!, vs[1]!), vs[2]!), 1 / 3)
  if (o.light.mode !== 'model' || !f.normals) return [{ paint: shade(f, o, p, mid, eye(mid)), polys }]
  const l = norm(o.light.direction)
  const k = f.normals.map((n, i) => {
    const world = vs[i]!,
      v = norm(eye(world)),
      d = dot(n, l),
      h = add(l, v)
    const spec = length(h) > 1e-7 ? Math.pow(Math.max(0, dot(n, norm(h))), 50) * p.lift : 0
    const floor = o.light.floor
    const contact = floor == null ? 0 : 0.22 * Math.exp(-Math.abs(world[1] - floor) * 15)
    const bounce = 0.15 * Math.max(0, -n[1]) * clamp(-d * 6)
    const core = 0.16 * Math.exp(-Math.pow((d + 0.08) * 7, 2))
    return clamp((d < 0 ? -0.63 : -0.63 + 0.97 * Math.sqrt(d)) + spec + bounce - core - contact, -1, 1)
  })
  const [a, b, c] = f.tri,
    steps = p.steps
  const mx = Math.round(Math.max(...k) * steps),
    mn = Math.round(Math.min(...k) * steps)
  const boundaries = (a: P, b: P, c: P, v: number[]) => {
    const scale = (u: number, w: number, t: number) => (u * v[0]! + w * v[1]! + t * v[2]!) / f.area
    return [
      scale(b[1] - c[1], c[1] - a[1], a[1] - b[1]),
      scale(c[0] - b[0], a[0] - c[0], b[0] - a[0]),
      scale(det([0, 0], b, c), det([0, 0], c, a), det([0, 0], a, b)),
    ] as V
  }
  const eq = boundaries(a.p, b.p, c.p, k),
    bands: { paint: string; polys: P[][] }[] = []
  for (let i = mn; i <= mx; i++) {
    const hi: V = [-eq[0], -eq[1], (i + 0.5) / steps - eq[2]],
      lo: V = [eq[0], eq[1], eq[2] - (i - 0.5) / steps]
    const pieces = polys.map((poly) => clip(clip(poly, lo), hi)).filter((poly) => poly.length >= 3)
    if (pieces.length)
      bands.push({
        paint: blend(f.paint, i < 0 ? p.ink : '#ffffff', o.light.contrast * Math.abs(i / steps)),
        polys: pieces,
      })
  }
  return bands
}
