import {underJaw} from './under-jaw'
import {drawNeckSeam} from './neck-contact'
import {neckStyle,bustNeck,type Neck, type NeckStyle} from './cervical'
import {neckMarks,addBust} from './neck-drawing'
import { SurfacePrint } from './transfer'
import { palette } from './media'
import {drawMouth,oralModel} from './oral'
import {jawModel,recordJaw} from './jaw'
import {drawNose} from './nasal'
import {earModel,drawAuricle} from './auricle'
import {orbitModel,eyeForm,eyebrow} from './orbital'
import { eyeGeometry } from './eyes'
import { z } from 'zod'
import { pinName } from './keys'
import { hex } from '../illustration/art'
import {
  type V,
  type P,
  placement,
  vec,
  num,
  range,
  sample,
  add,
  mul,
  close,
  spline,
  lerp,
  tau,
  X,
  Y,
  Z,
  O,
  clamp,
} from './space'
import { type Part, type Pen, type Layer } from './board'
import {faceRuler} from './ruler'
import { planeDesign, designSurface } from './profile-form'
import { ring, ellipsoid, mass, spindle, sweep } from './forms'
import { profile } from './sections'

// Independent muscle travel. Positive values raise a margin. Units
// are normalized to the socket, so a face keeps its own proportions.
const muscle = num.min(-1).max(1).default(0)
const actingSide = z.object({
  inner: muscle, arch: muscle, tail: muscle,
  upper: muscle, cheek: muscle,
}).strict()
export const actingStyle = z.object({
  left: actingSide.default({}), right: actingSide.default({}), stretch: muscle,
}).strict()
export type ActingStyle = z.infer<typeof actingStyle>
export const faceStyle = z
  .object({
    planes: planeDesign.optional(),
    jaw: num.min(0.72).max(1.25).default(1),
    nose: num.min(0.35).max(1.7).default(1),
    // Roundness widens the opening near the corners without shifting the
    // sockets. The two lids can also close independently in a wink or squint.
    lookAt: z.union([vec, z.object({ pin: pinName, offset: vec.default([0, 0, 0]) }).strict()]).optional(),
    eyeModel: z.enum(['surface', 'sphere']).default('surface'),
    roundness: num.min(0).max(1).default(0),
    acting: actingStyle.optional(),
    browTilt: num.min(-1).max(1).default(0),
    lids: z
      .object({ left: num.min(0).max(1).optional(), right: num.min(0).max(1).optional() })
      .strict()
      .optional(),
    eye: num.min(0.72).max(1.23).default(1),
    gaze: z.tuple([num.min(-1).max(1), num.min(-1).max(1)]).default([0, 0]),
    brow: num.min(-1).max(1).default(0),
    smile: num.min(-1).max(1).default(0),
    purse: num.min(0).max(1).default(0),
    mouthTilt: num.min(-1).max(1).default(0),
    blink: num.min(0).max(1).default(0),
    mouth: num.min(0).max(1).default(0),
    expressive: num.min(0).max(1).default(0),
    freckles: z.boolean().default(false),
    hair: z.enum(['none', 'crop', 'swept', 'coils']).default('none'),
    // Optional depth of swept-up hair below the eye plane. On the
    // return over the occiput the jaw section is no longer the hairline.
    hairNape: num.min(.12).max(.32).optional(),
    hairColor: hex.default('#463334'),
    color: hex.default('#e0ae86'),
    iris: hex.default('#49787a'),
  })
  .strict()
export const headItem = z
  .object({ ...placement, type: z.literal('head'), ...faceStyle.shape, neck:neckStyle.optional(), bust: z.boolean().default(true) })
  .strict()
export type FaceStyle = z.infer<typeof faceStyle>

export const headLevels = {
  crown: 0.5,
  hairline: 0.34,
  brow: 0.06,
  eyes: -0.01,
  sockets: -0.08,
  nose: -0.22,
  lips: -0.22 - 0.28 / 3,
  chinFold: -0.22 - 0.56 / 3,
  chin: -0.5,
} as const
const gauss = (x: number, s: number) => Math.exp(-((x / s) ** 2))
/** A continuous transverse skull surface permits one set of placements
 * through front, profile and rear views. Local unit = crown to chin. */
export function headSurface(s: FaceStyle) {
  const w = profile([
    [-0.5, 0.016],
    [-0.48, 0.096 * s.jaw],
    [-0.436, 0.161 * s.jaw],
    [-0.345, 0.245 * s.jaw],
    [-0.25, 0.281 * s.jaw],
    [-0.14, 0.325],
    [-0.078, 0.346],
    [0.09, 0.36],
    [0.23, 0.352],
    [0.35, 0.297],
    [0.44, 0.211],
    [0.488, 0.096],
    [0.5, 0.005],
  ])
  const front = profile([
    [-0.5, 0.259],
    [-0.476, 0.314],
    [-0.444, 0.34],
    [-0.403, 0.322],
    [-0.35, 0.355],
    [-0.296, 0.368],
    [-0.245, 0.35],
    [-0.165, 0.355],
    [-0.083, 0.354],
    [-0.012, 0.343],
    [0.06, 0.376],
    [0.21, 0.367],
    [0.31, 0.323],
    [0.405, 0.231],
    [0.48, 0.09],
    [0.5, -0.027],
  ])
  const back = profile([
    [-0.5, 0.252],
    [-0.46, 0.163],
    [-0.36, 0.014],
    [-0.27, -0.12],
    [-0.218, -0.274],
    [-0.14, -0.379],
    [0, -0.453],
    [0.15, -0.465],
    [0.27, -0.423],
    [0.38, -0.327],
    [0.47, -0.173],
    [0.5, -0.033],
  ])
  const dessin = profile([
    [-0.5, 0.014],
    [-0.486, 0.085 * s.jaw],
    [-0.45, 0.169 * s.jaw],
    [-0.38, 0.265 * s.jaw],
    [-0.25, 0.339 * s.jaw],
    [-0.14, 0.364],
    [0.04, 0.376],
    [0.22, 0.351],
    [0.36, 0.302],
    [0.48, 0.118],
    [0.5, 0.005],
  ])
  const softened = profile([
    [-0.5, 0.281],
    [-0.476, 0.319],
    [-0.42, 0.335],
    [-0.319, 0.346],
    [-0.23, 0.358],
    [-0.134, 0.361],
    [-0.032, 0.356],
    [0.098, 0.376],
    [0.225, 0.372],
    [0.328, 0.328],
    [0.43, 0.206],
    [0.493, 0.06],
    [0.5, -0.027],
  ])
  const style = s.expressive
  const globes = s.planes || s.eyeModel === 'sphere' || s.lookAt ? eyeGeometry(s.eye, s.gaze, .326-(s.planes ? s.planes.socketInset+.013 : 0),s.planes) : undefined
  if(s.planes){
    const planes=designSurface(s.planes,s,globes)
    const {point,at,width,depth}=planes
    return {point,at,width,depth,globes,planes}
  }
  const width = (y: number) => lerp(w(clamp(y, -0.5, 0.5)), dessin(clamp(y, -0.5, 0.5)), style)
  const depth = (x: number, y: number, rear = false) => {
    y = clamp(y, -0.5, 0.5)
    const u = clamp(Math.abs(x) / width(y)),
      a = lerp(front(y), softened(y), style),
      b = back(y)
    const t = (a + b) / 2,
      shape = 2 + 0.52 * gauss(y + 0.14, 0.33)
    const z = t + (rear ? -1 : 1) * (a - b) * 0.5 * Math.pow(Math.max(0, 1 - u ** shape), 1 / shape)
    if (rear) return z
    const e = Math.abs(x) - 0.155
    const brow = 0.018 * gauss(y - 0.048, 0.031) * gauss(e, 0.1)
    const socket = -0.026 * gauss(y + 0.008, 0.062) * gauss(e, 0.115)
    const eye = 0.03 * gauss(y + 0.008, 0.038) * gauss(e, 0.067)
    const cheek = 0.037 * gauss(y + 0.108, 0.078) * gauss(Math.abs(x) - 0.203, 0.102)
    const nose =
      s.nose *
      (0.071 * gauss(y + 0.122, 0.102) * gauss(x, 0.048) +
        0.085 * gauss(y + 0.177, 0.042) * gauss(x, 0.052) +
        0.052 * gauss(y + 0.199, 0.024) * gauss(Math.abs(x) - 0.058, 0.027))
    const muzzle = 0.024 * gauss(y + 0.301, 0.072) * gauss(x, 0.115)
    const lip = (0.018 * gauss(y + 0.3, 0.013) + 0.021 * gauss(y + 0.338, 0.019)) * gauss(x, 0.084)
    const relief =
      z +
      ((brow + socket + eye + cheek) * (1 - 0.45 * style) + nose + (muzzle + lip) * (1 - 0.78 * style)) *
        Math.min(1, (1 - u) * 12)
    if (!globes) return relief
    const rim =
      0.024 *
      (0.45 + 0.55 * style) *
      gauss(Math.abs(x) - 0.275, 0.071) *
      gauss(y + 0.023, 0.14) *
      Math.min(1, (1 - u) * 10)
    const globe = globes.surface(x, y)
    return lerp(relief + rim, globe.depth, globe.weight)
  }
  const point = (x: number, y: number, lift = 0): V => [x, y, depth(x, y) + lift]
  const at = (t: number, y: number): V => {
    const x = width(y) * Math.sin(tau * t)
    return [x, y, depth(x, y, Math.cos(tau * t) < 0)]
  }
  return { point, at, depth, width, globes, planes:undefined }
}

export function drawHead(p: Part, s: FaceStyle, bust = false, small = false, neck?:NeckStyle, carried?:Neck, sections=48) {
  p.pin('base', O)
  const features = p.board.options.spot?.features
  const portrait = features === 'portrait', simple = features === 'simple'
  const surface = headSurface(s)
  const { point, at, depth, width, globes, planes } = surface
  const style = s.expressive
  const aim = s.lookAt
  const target = aim && !Array.isArray(aim) ? p.resolvePin(aim.pin, aim.offset, 'Gaze') : aim
  if (target) p.pin('gaze-target', target)
  const wrap = (id: string, y: number, layer: Layer, pen: Pen = 'under') =>
    p.guide(
      id,
      sample(60, (t) => at(t, y)),
      layer,
      pen,
    )
  const draw = (id: string, pts: P[], weight = 1, pen: Pen = 'line', lift = 0.004, layer: Layer = 'ink') => {
    const xy = spline(
      pts.map(([x, y]) => [x, y, 0]),
      small ? 3 : 6,
    )
    mark(
      id,
      xy.map(([x, y]) => point(x, y, lift)),
      { layer, pen, weight, lift: 0.004, through: layer === 'forms' || layer === 'landmarks' },
    )
  }
  const edge = (id: string, pts: V[], weight = 1, pen: Pen = 'line') =>
    p.line(id, spline(pts, 4), { weight, pen, lift: 0.006 })
  // A full figure shares its budget with the limbs and costume.
  // Use a stable sampling grid on the broad cranial shell. Keep the
  // full portrait sampling on the eyes, ears, nose, mouth and jaw.
  const mountedPortrait=!!carried&&!small&&!!planes
  const n = small ? 40 : mountedPortrait?68:92
  const ys = Array.from(
    new Set([
      ...sample(small ? 22 : mountedPortrait?32:44, (t) => -0.5 * Math.cos(t * Math.PI)),
      ...Object.values(headLevels),
      // Use fixed ring indices through expression changes so attached ink stays put.
      ...(planes ? [...range(small ? 44 : mountedPortrait?61:87, i => -.49 + i * (small ? .010 : mountedPortrait?.00717:.005)),
        -.499,-.498,-.497,-.494,-.492,-.287,-.278,
        .453,.475,.483,.487,.49,.4925,.495,.496,.4975,.499] : []),
      -0.21,
      -0.203,
      -0.197,
      -0.19,
      -0.185,
      -0.18,
      -0.175,
      -0.164,
      -0.11,
      -0.302,
      -0.338,
      -0.365,
    ]),
  ).sort((a, b) => a - b).filter((y,i,row)=>!planes || !i || y-row[i-1]! > 1e-7)
  const pad=s.planes?.character?.underChin
  const skull = ys.map((y) =>
    range(n, (i) => {
      const t = i / n
      const u=t - 0.055 * Math.sin(t * tau)
      const point=(planes?.cranium??at)(u, planes?.yAt(y)??y)
      return pad?underJaw(point,u,y,pad):point
    }),
  )
  const first = p.board.faces.length
  p.skin('cranium', skull, { color: s.color, weight: small ? 0.83 : 1, envelope:!!planes,
    underlying:planes?['cranium','upper-lip-roll','lower-lip-roll','parted','teeth','lower-teeth','tongue']:undefined,
    insideWeight: planes ? 0 : small ? 0.43 : 0.494 })
  // Place facial paint and its outline directly on the skull facets.
  const transfer = (globes || !small || !!features || !!planes) && !p.board.capture ? new SurfacePrint(p, first) : undefined
  const mark: Part['line'] = (id, ps, o = {}) =>
    transfer && (o.layer ?? 'ink') === 'ink' ? transfer.line(id, ps, o) : p.line(id, ps, o)
  const band: Part['skin'] = (id, rows, o = {}) =>
    transfer ? transfer.band(id, rows, o) : p.skin(id, rows, o)
  const landmarks=planes?{...headLevels,chin:planes.floor,chinFold:planes.fold,lips:planes.seam}:headLevels
  p.measure('proportions', landmarks)
  for (const [name, y] of Object.entries(landmarks)) {
    p.pin(name, point(0, y))
    wrap(name, y, 'landmarks', name === 'brow' || name === 'nose' ? 'axis' : 'under')
  }
  mass(p, 'brain', [0, 0.09, -0.045], [0.368, 0.413, 0.426], O, 'forms')
  p.guide(
    'tilt',
    [
      [0, -0.54, 0],
      [0, 0.57, 0],
    ],
    'gesture',
    'axis',
  )
  p.guide(
    'median',
    ys.map((y) => point(0, planes?.yAt(y)??y)),
    'gesture',
    'accent',
    1.2,
  )
  const jaw=planes?jawModel(planes,s):undefined
  if(planes&&jaw)recordJaw(p,planes,jaw)
  p.guide(
    'jaw',
    jaw?.border??[
      [0, -0.5, 0.25],
      [-0.239, -0.34, 0.05],
      [-0.34, -0.01, 0],
      [0, 0.06, 0.376],
      [0.34, -0.01, 0],
      [0.239, -0.34, 0.05],
      [0, -0.5, 0.25],
    ],
    'forms',
    'bone',
  )
  const front = sample(16, (t) => at(lerp(-0.13, 0.13, t), 0.06))
  p.guide('brow', front, 'gesture', 'bone')
  const anatomy = (id: string, ps: V[], pen: Pen = 'muscle', weight = 1) =>
    p.line(id, ps, { layer: 'anatomy', pen, weight, lift: 0.023, through: false })
  const keystone: V[] = [point(-0.075, 0.062), point(0.075, 0.062), point(0.039, -0.01), point(-0.039, -0.01)]
  anatomy('keystone', close(keystone), 'accent', 1.2)
  const tip = point(0, planes?.tip ?? -0.17)
  p.pin('nose-tip', tip)
  anatomy(
    'muzzle',
    planes?sample(48,t=>planes.core.barrel(.5+.5*Math.cos(t*tau),.5+.5*Math.sin(t*tau))):
      sample(48, (t) => point(0.145 * Math.cos(t * tau), -0.314 + 0.092 * Math.sin(t * tau))),
  )
  anatomy(
    'muzzle-arc',
    planes?sample(24,t=>planes.core.barrel(t,.5)):
      sample(24, (t) => point(lerp(-0.136, 0.136, t), headLevels.lips)),
  )
  anatomy('alar-plane', close([point(-0.081, -0.207), tip, point(0.081, -0.207), point(0, -0.224)]), 'bone')
  let throat: SurfacePrint | undefined, mantle: SurfacePrint | undefined, nape: SurfacePrint | undefined

  if(planes&&pad&&pad>.39&&!simple){
    // A short taper describes the plane change under the chin.
    // Do not draw a second complete jawline or ring around the neck.
    p.line('jaw-turn',sample(29,t=>planes.cranium((t-.5)*.323,
      planes.yAt(-.49+.014*(2*t-1)**2))),{pen:'line',weight:1.19*pad,
      load:[0,.36,.92,.99,.83,.34,0],lift:.0023})
  }
  const attached=bust&&(neck||planes)?bustNeck(planes,neck??neckStyle.parse({})):undefined
  if(attached){
    addBust(p,attached,s.color)
    neckMarks(p,attached,{small})
  }else if (bust) {
    const neckStart = p.board.faces.length
    spindle(
      p,
      'neck',
      [0, -0.15, -0.124],
      [0, -0.85, -0.171],
      [
        [0, 0.188, 0.209],
        [0.33, 0.162, 0.177],
        [0.66, 0.199, 0.2],
        [1, 0.347, 0.25],
      ],
      X,
      0,
      { color: s.color, weight: 0.87 },
      24,
    )
    if (transfer) {
      throat = new SurfacePrint(p, neckStart)
      nape = new SurfacePrint(p.child('rear', O, [180, 0, 0]), neckStart)
    }
    const mantleStart = p.board.faces.length
    const shoulder = (h: number, w: number, d: number) => ring([0, h, -0.167], mul(X, w), mul(Z, d), 36, 0.78)
    p.skin(
      'mantle',
      [
        shoulder(-0.87, 0.701, 0.299),
        shoulder(-0.805, 0.644, 0.295),
        shoulder(-0.751, 0.528, 0.262),
        shoulder(-0.707, 0.392, 0.241),
        shoulder(-0.594, 0.19, 0.196),
      ],
      { color: s.color, weight: 0.94 },
    )
    if (transfer) mantle = new SurfacePrint(p, mantleStart, -1)
    p.pin('notch', [0, -0.824, 0.141])
    p.pin('c7', [0, -0.649, -0.37])
  }
  const fitted=attached??carried
  if(fitted&&!p.board.capture)drawNeckSeam(p,fitted,skull,attached?56:sections)
  const outerEyes:V[]=[]
  for (const sign of [-1, 1]) {
    const side = sign > 0 ? 'left' : 'right'
    const mirror = (ps: P[]) => ps.map(([x, y]): P => [sign * x, y])
    const ear: V = planes?.ear(sign) ?? [(0.352 + 0.021 * style) * sign, -0.074, -0.018]
    p.pin(side + '-ear', ear)
    p.guide(
      side + '-plane',
      close(ring([sign * 0.308, 0.06, -0.038], mul(Y, 0.28), mul(Z, 0.322), 36)),
      'forms',
      'bone',
    )
    p.guide(
      side + '-quadrant',
      [
        [sign * 0.308, -0.22, -0.038],
        [sign * 0.308, 0.34, -0.038],
      ],
      'forms',
      'under',
    )
    p.guide(
      side + '-side-brow',
      [
        [sign * 0.308, 0.06, -0.36],
        [sign * 0.308, 0.06, 0.284],
      ],
      'forms',
      'under',
    )
    anatomy(
      side + '-socket',
      close([
        point(sign * 0.068, 0.052),
        point(sign * 0.266, 0.043),
        point(sign * 0.258, -0.08),
        point(sign * 0.058, -0.08),
      ]),
      'bone',
    )
    anatomy(side + '-keystone-wall', [point(sign * 0.039, -0.01), point(sign * 0.034, -0.169), tip], 'accent')
    anatomy(
      side + '-zygomatic',
      [
        add(ear, [0, 0.103, 0]),
        point(sign * 0.248, -0.096),
        point(sign * 0.205, -0.193),
        [sign * 0.248, -0.316, 0.04],
      ],
      'muscle',
    )
    if (bust&&!attached) {
      const sternum: V = [sign * 0.046, -0.822, 0.148]
      const mastoid: V = [sign * 0.228, -0.21, -0.095]
      anatomy(side + '-scm', spline([mastoid, [sign * 0.144, -0.53, -0.016], sternum]), 'muscle')
      anatomy(
        side + '-trapezius',
        [mastoid, [sign * 0.145, -0.492, -0.256], [sign * 0.59, -0.794, -0.25]],
        'muscle',
      )
      const trace = (surface: SurfacePrint | undefined, id: string, ps: V[], weight: number, pen: Pen) => {
        const pts = surface === nape && nape ? ps.map(([x, y, z]): V => [-x, y, -z]) : ps
        if (surface) surface.line(id, spline(pts, 4), { pen, weight })
        else edge(id, ps, weight, pen)
      }
      trace(
        throat,
        side + '-neck-tendon',
        [
          [sign * 0.183, -0.336, -0.014],
          [sign * 0.156, -0.51, 0.007],
          [sign * 0.103, -0.665, 0.066],
          [sign * 0.056, -0.773, 0.142],
        ],
        0.72,
        'crease',
      )
      trace(
        mantle,
        side + '-clavicle',
        [
          [sign * 0.052, -0.814, 0.149],
          [sign * 0.123, -0.785, 0.148],
          [sign * 0.28, -0.78, 0.132],
          [sign * 0.43, -0.767, 0.074],
        ],
        0.83,
        'crease',
      )
      trace(
        nape,
        side + '-nape',
        [
          [sign * 0.14, -0.265, -0.217],
          [sign * 0.08, -0.49, -0.32],
          [sign * 0.29, -0.749, -0.338],
        ],
        0.8,
        'crease',
      )
    }
    if(planes&&s.planes?.earForm==='cup'){
      drawAuricle(p,earModel(planes,s.planes,sign),s,small)
    }else {
    // Ear helix and antihelix face the side plane and turn with it.
    const earStart = p.board.faces.length,
      tilt: V = [sign * -27, -21, sign * 6]
    ellipsoid(
      p,
      side + '-ear',
      ear,
      [0.069, 0.131, 0.094],
      { color: s.color, weight: 0.82 },
      tilt,
      small ? 10 : 20,
    )
    const shell = transfer
      ? new SurfacePrint(p.child(side, ear, tilt).child('ear', O, [90 * sign, 0, 0]), earStart, -1)
      : undefined
    const earPoint = ([z, y]: P): V =>
      add(ear, [
        sign * (0.077 - 0.023 * (z * z + y * y) - 0.031 * z),
        0.121 * y,
        0.074 * z - 0.039 * y + 0.029,
      ])
    const helix: P[] = [
      [0.67, 0.25],
      [0.37, 0.61],
      [-0.11, 0.75],
      [-0.64, 0.51],
      [-0.68, -0.08],
      [-0.28, -0.58],
    ]
    const earLine = (id: string, points: P[], weight: number, pen: Pen) => {
      if (shell)
        shell.line(
          id,
          spline(
            points.map(([z, y]): V => [-sign * z * 0.094, 0.131 * y, 0]),
            5,
          ),
          { pen, weight },
        )
      else edge(side + '-' + id, points.map(earPoint), weight, pen)
    }
    earLine('helix', helix, 0.87, 'crease')
    earLine(
      'upper-ear',
      [
        [0.12, 0.8],
        [0.35, 0.65],
        [0.4, 0.32],
        [0.32, 0.18],
      ],
      0.8,
      'line',
    )
    earLine(
      'concha',
      [
        [0.43, 0.23],
        [-0.16, 0.27],
        [-0.23, -0.095],
        [0.17, -0.3],
        [0.13, -0.5],
      ],
      0.84,
      'line',
    )
    }
    const closeAmount = s.lids?.[side] ?? s.blink,
      round = s.roundness
    const e = 0.156,
      a = (0.094 + (globes ? 0.004 : 0.008) * style) * s.eye,
      open = (1 - closeAmount) * s.eye * (1 + 0.88 * style)
    const lid = (t: number, top: boolean): P => {
      const y =
        -0.016 +
        (s.planes?.eyeRise ?? 0) * (t - .5) +
        0.011 * t +
        0.004 * s.smile * t +
        style * (-0.012 + 0.016 * t) +
        round * (0.008 - 0.017 * t + 0.036 * closeAmount * Math.sin(t * Math.PI))
      const h = Math.sin(t * Math.PI)
      const shape = round === 0 ? h : Math.max(0, h) ** (1 - 0.43 * round)
      const arch =
        shape *
        (top
          ? 0.036 * (1.32 - 0.64 * t + 0.32 * round * t)
          : -0.026 * (0.65 + 0.7 * t + 0.19 * round * (1 - t))) *
        open
      return [sign * (e + (2 * t - 1) * a), y + arch]
    }
    const brush = (!!globes && style > 0.5 && !small) || !!features
    const ink = palette(p.board.options).ink
    const sweepInk = (id: string, rows: V[][]) =>
      band(side + '-' + id, rows, {
        wrap: false,
        cap: false,
        color: ink,
        inkFill: ink,
        pen: false,
        smooth: false,
      })
    const orbit=planes&&globes?orbitModel(s,globes,sign):undefined
    if(orbit){
      outerEyes.push(eyeForm(p,surface,s,orbit,sign,target,small))
    } else {
    const eyelid = (upper: boolean) =>
      sample(24, (t) => point(...lid(t, upper), globes || !small ? 0 : 0.005))
    const upper = eyelid(true),
      lower = eyelid(false)
    if (open > 0.05) {
      if (transfer) {
        if (p.want('values')) transfer.track(side + '-white')
        if (p.want('ink') || p.want('values')) transfer.track(side + '-pupil')
      }
      const white = sample(20, (t) =>
        sample(6, (j) => {
          const xy = lid(t, true),
            height = lerp(xy[1], lid(t, false)[1], j)
          return point(xy[0], height, 0.002)
        }),
      )
      band(side + '-white', white, { color: '#fff9ee', cap: false, wrap: false, pen: false, smooth: false })
    }
    // The fold, near rim and lashes follow the same aperture as the eye.
    // A fixed outer line crosses the sclera when a stylized eye opens wide.
    if (brush) {
      sweepInk(
        'lash-band',
        sample(28, (t) => {
          const [x, y] = lid(t, true)
          const w = 0.001 + (portrait ? .013 : .0097) * Math.sin(Math.PI * t) ** 0.55 * (0.54 + t)
          return [point(x, y - 0.0012, 0.012), point(x, y + w, 0.012)]
        }),
      )
    }
    mark(side + '-upper-lid', upper, {
      weight: brush ? 0.93 : (small ? 0.87 : 1.68) * (1 + 0.37 * style),
      lift: 0.014,
    })
    if (open > 0.05)
      mark(side + '-lower-lid', lower.slice(simple ? 12 : 3, -1), { pen: 'crease', weight: 0.87, lift: 0.006 })
    if (portrait && style > .1) {
      // One swept taper meets the outer corner.
      const [x,y]=lid(.81,true), [end,rise]=lid(.995,true)
      sweepInk('outer-lash',sample(18,t=>{
        const u=lerp(x,end+sign*.029,t), v=lerp(y+.003,rise+.022,t)-.011*Math.sin(t*Math.PI)
        const d=.011*(1-t**2)
        return [point(u,v-d*.74,.012),point(u,v+d,.012)]
      }))
    }
    if (!features && style > 0.1) {
      for (let i = 0; i < 3; i++) {
        const [x, y] = lid(0.84 + i * 0.058, true)
        if (brush) {
          sweepInk(
            'lash-' + i,
            sample(10, (t) => {
              const dx = 0.038 - 0.004 * i,
                h = y + (0.021 - 0.004 * i) * t * t + 0.002 * t
              const r = (0.0059 - 0.0007 * i) * (1 - t ** 1.45)
              return [point(x + sign * dx * t, h - r, 0.0115), point(x + sign * dx * t, h + r, 0.0115)]
            }),
          )
        } else
          draw(
            side + '-lash',
            [
              [x, y],
              [x + sign * 0.018, y + 0.002],
              [x + sign * (0.031 - 0.004 * i), y + style * (0.016 - 0.004 * i)],
            ],
            style * (small ? 0.56 : 1.32),
            'line',
            0.007,
          )
      }
    }
    if (!small && !simple) {
      const crease = sample(20, (t) => {
        const [x, y] = lid(0.095 + 0.735 * t, true)
        return point(x, y + 0.015 + 0.005 * Math.sin(t * Math.PI), 0.004)
      })
      mark(side + '-lid-fold', crease, { pen: 'thin', weight: 0.83, lift: 0.004 })
    }
    p.pin(side + '-eye', point(sign * e, -0.01))
    p.pin(side + '-canthus', upper[0]!)
    p.pin(side + '-outer-corner', upper[upper.length - 1]!)
    outerEyes.push(upper[upper.length-1]!)
    const sight = globes?.aim(sign, target)
    if (globes && sight) {
      p.pin(side + '-globe', globes.origin(sign))
      if (target) {
        const end = add(globes.origin(sign), sight.direction, 0.77)
        p.pin(side + '-sight', end)
        p.guide(side + '-aim', [globes.origin(sign), end], 'landmarks', 'axis')
        if (sight.error > 0.01)
          p.warn(
            side +
              ' eye misses its gaze target by ' +
              sight.error.toFixed(2) +
              '°. Turn the head toward the target.',
          )
      }
      p.measure(side + '-gaze', {
        origin: p.world(globes.origin(sign)),
        direction: p.vector(sight.direction).map((n) => n / p.size),
        radius: globes.R * p.size,
        error: sight.error,
      })
    }
    const reveals = (x: number, y: number, margin = 0) => {
      const t = (sign * x - e + a) / (2 * a)
      return t > 0 && t < 1 && lid(t, false)[1] + margin <= y && y <= lid(t, true)[1] - margin
    }
    if (open > 0.05) {
      const x = sign * e + (globes && sight ? globes.R * sight.direction[0] : s.gaze[0] * 0.049 * s.eye)
      const y =
        globes && sight
          ? -0.011 + globes.R * sight.direction[1]
          : -0.01 - 0.0015 * style + s.gaze[1] * (0.018 + style * 0.016)
      p.pin(side + '-iris-center', point(x, y, globes || !small ? 0 : 0.006))
      // Clip iris and pupil to asymmetrical lids in facial coordinates.
      for (const [name, r, shade] of [
        ['iris', (0.035 + 0.023 * style) * s.eye, s.iris],
        ['pupil', (0.016 + 0.016 * style) * s.eye, '#222334'],
      ] as const) {
        const cols: V[][] = []
        const count = round > 0 || globes ? 28 : 20
        // Integrate the two column profiles in head coordinates. This
        // isolates lid overlap from camera angle and other occluders.
        let whole = 0,
          visible = 0,
          prevWidth = 0,
          prevGap = 0,
          prevX = 0
        for (let j = 0; j <= count; j++) {
          const dx = round > 0 ? -r * Math.cos((Math.PI * j) / count) : r * (j / 10 - 1)
          const dy = Math.sqrt(Math.max(0, r * r - dx * dx)) * (1 + 0.132 * round)
          const section = globes?.section(r, j / count, sight?.direction)
          const across = section ? sign * e + section.dx : x + dx
          const t = (across * sign - e + a) / (2 * a)
          const bottom = section ? -0.011 + section.lo : y - dy,
            top = section ? -0.011 + section.hi : y + dy
          const lo = Math.max(bottom, lid(t, false)[1])
          const hi = Math.min(top, lid(t, true)[1])
          const gap = t >= 0 && t <= 1 ? Math.max(0, hi - lo) : 0
          if (j) {
            whole += ((prevWidth + top - bottom) * (across - prevX)) / 2
            visible += ((prevGap + gap) * (across - prevX)) / 2
          }
          prevWidth = top - bottom
          prevGap = gap
          prevX = across
          if (hi < lo || (!round && !globes && hi === lo) || t < 0 || t > 1) continue
          const h = name === 'iris' ? 0.006 : 0.01
          cols.push(sample(5, (t) => point(across, lerp(lo, hi, t), h)))
        }
        if (name === 'pupil')
          p.measure(side + '-exposure', {
            fraction: whole && cols.length >= 2 ? clamp(visible / whole) : 0,
            closure: closeAmount,
            center: reveals(x, y),
          })
        if (cols.length >= 2)
          band(side + '-' + name, cols, {
            color: shade,
            cap: false,
            wrap: false,
            pen: name === 'pupil' ? false : 'crease',
            inkFill: name === 'pupil' ? '#1e2133' : undefined,
            weight: 0.74,
          })
        if (portrait && cols.length >= 2 && name === 'iris') {
          const top = cols.map(col => {
            const [xx,lo]=col[0]!, hi=col[col.length-1]![1]
            const shadow=clamp(y-.011+.16*(xx-x),lo,hi)
            return [point(xx,shadow,.007),point(xx,hi,.007)]
          })
          sweepInk('iris-shade',top)
        }
      }
      if (features && open>.25) {
        const r=.009*s.eye
        const offsets=[[-.012,.014],[-.006,.006],[.004,.004],[.009,-.005]] as const
        const shine=offsets.map(([u,v])=>[x+u*s.eye,y+v*s.eye] as P)
          .find(([dx,dy])=>reveals(dx,dy,r)&&reveals(dx-r,dy,r)&&reveals(dx+r,dy,r))
        if(shine){
          const [dx,dy]=shine
          band(side+'-catch',sample(16,t=>{
            const xx=dx-r*Math.cos(t*Math.PI),h=r*Math.sin(t*Math.PI)
            return [point(xx,dy-h,.016),point(xx,dy+h,.016)]
          }),{color:'#ffffff',inkFill:'#ffffff',cap:false,wrap:false,pen:false,smooth:false})
        }
      } else if (
        !features && !small &&
        open > 0.55 &&
        reveals(x - 0.011, y + 0.01, 0.005) &&
        reveals(x - 0.008, y + 0.012, 0.005)
      ) {
        mark(side + '-catch', [point(x - 0.011, y + 0.01, 0.016), point(x - 0.008, y + 0.012, 0.016)], {
          pen: 'shine',
          weight: 1.69,
        })
      }
    }
    }
    const offset = sign * s.browTilt
    const h = 0.054 + s.brow * 0.036 + style * 0.046 + 0.025 * offset
    if(orbit)eyebrow(p,surface,s,orbit,sign)
    else if (brush) {
      const height = profile([
        [0, h - 0.019],
        [0.27, h - 0.004],
        [0.58, 0.068 + s.brow * 0.008 + style * 0.044 + 0.021 * offset],
        [0.855, 0.041 + style * 0.03 + 0.019 * offset],
        [1, 0.022 + style * 0.028 + 0.016 * offset],
      ])
      const thickness = profile([
        [0, 0.0002],
        [0.035, 0.0085],
        [0.115, 0.011],
        [0.47, 0.0107],
        [0.65, 0.009],
        [0.86, 0.0047],
        [1, 0.0003],
      ])
      sweepInk(
        'brow',
        sample(32, (t) => {
          const x = sign * (0.054 + 0.23 * t),
            r = thickness(t)
          // Keep a narrow gap above the aperture in extreme expressions.
          const u = clamp((sign * x - e + a) / (2 * a))
          const y = Math.max(lid(u,true)[1] + 0.016 + r, height(t)+(s.planes?.eyeLevel??0))
          return [point(x, y - r, 0.007), point(x, y + r, 0.007)]
        }),
      )
    } else {
      draw(
        side + '-brow',
        mirror([
          [0.058, h - 0.014],
          [0.119, h + 0.001],
          [0.195, 0.075 + s.brow * 0.008 + style * 0.044 + 0.019 * offset],
          [0.26, 0.047 + style * 0.031 + 0.019 * offset],
          [0.285, 0.031 + style * 0.029 + 0.016 * offset],
        ]),
        small ? 1 : 2.06 + style * 1.44,
        'line',
      )
      if (!small) {
        draw(
          side + '-brow-tip',
          mirror([
            [0.061, h - 0.028],
            [0.121, h - 0.012],
            [0.203, 0.063 + style * 0.04 + 0.019 * offset],
            [0.249, 0.046 + style * 0.034 + 0.019 * offset],
          ]),
          1.08,
          'crease',
        )
        for (let j = 0; j < 8; j++) {
          const x = 0.064 + j * 0.009
          draw(
            side + '-brow-stroke',
            mirror([
              [x, h - 0.02 + 0.0018 * j],
              [x + 0.021, h - 0.002 + 0.001 * j],
            ]),
            0.67,
            'crease',
          )
        }
      }
    }
    if (!orbit && !small && !features && closeAmount < 0.6) {
      const rim = sample(12, (t) => {
        const [x, y] = lid(0.39 + 0.41 * t, false)
        return point(x, y - 0.009 - 0.004 * Math.sin(Math.PI * t), 0.004)
      })
      mark(side + '-lower-rim', rim, { pen: 'light', weight: 0.63, lift: 0.004 })
    }
    if (s.freckles) {
      for (const [i, [x, y]] of (
        [
          [0.119, -0.122],
          [0.174, -0.108],
          [0.215, -0.121],
          [0.151, -0.149],
          [0.253, -0.104],
          [0.092, -0.144],
          [0.234, -0.153],
          [0.182, -0.139],
        ] as P[]
      ).entries()) {
        const r = 0.003 + 0.0015 * Math.sin(i * 3.1 + 0.6)
        const xx = sign * (x + 0.008 * Math.sin(sign * (i + 1))),
          yy = y + 0.008 * Math.cos(sign * i + 0.4)
        const loop = range(8, (j) =>
          point(xx + r * Math.cos((tau * j) / 8), yy + r * Math.sin((tau * j) / 8), 0.003),
        )
        if (transfer) transfer.fill(side + '-freckles', [loop], '#874837', '#614238')
        else
          p.mesh(side + '-freckles', loop, [[0, 1, 2, 3, 4, 5, 6, 7]], {
            pen: false,
            color: '#874837',
            inkFill: '#614238',
          })
      }
    }
    if (planes)continue
    if (style < 0.5)
      draw(
        side + '-ala',
        mirror([
          [0.021, -0.217],
          [0.049, -0.208],
          [0.069, -0.217],
          [0.082, -0.203],
          [0.077, -0.188],
        ]),
        small ? 0.72 : 1.12,
        'crease',
      )
    draw(
      side + '-nostril',
      mirror([
        [0.018, -0.215],
        [0.045, -0.208],
        [0.06, -0.212],
      ]),
      1.14 - style * 0.32,
      'line',
    )
    if (!small && style < 0.5) {
      draw(
        side + '-cheek',
        mirror([
          [0.236, -0.089],
          [0.265, -0.119],
          [0.264, -0.149],
        ]),
        0.66,
        'light',
      )
      draw(
        side + '-philtrum',
        mirror([
          [0.015, -0.23],
          [0.019, -0.254],
          [0.029, -0.276],
        ]),
        0.59,
        'light',
      )
    }
  }
  if(planes)drawNose(p,planes,s,small)
  else {
  if (style < 0.5)
    draw(
      'tip',
      [
        [0, -0.22],
        [-0.014, -0.218],
        [-0.033, -0.212],
      ],
      0.97,
      'line',
    )
  const far = p.cam.toEye(p.world(O)).reduce((q, v, i) => q + v * p.vector(X)[i]!, 0) > 0 ? -1 : 1
  if (style < 0.5)
    draw(
      'bridge',
      [
        [0.04 * far, -0.03],
        [0.033 * far, -0.057],
        [0.039 * far, -0.096],
        [0.04 * far, -0.13],
        [0.035 * far, -0.157],
      ],
      0.79,
      'crease',
    )
  else
    draw(
      'bridge',
      [
        [0.021 * far, -0.135],
        [0.031 * far, -0.161],
        [0.035 * far, -0.18],
        [0.029 * far, -0.191],
        [0.015 * far, -0.196],
      ],
      0.81,
      'crease',
    )
  }
  if(planes){
    const volume=oralModel(planes,s)
    p.pin('mouth-right',volume.inside(0,0))
    p.pin('mouth-left',volume.inside(1,0))
    p.pin('mouth-center',volume.inside(.5,0))
    p.pin('chin-front',point(0,planes.chinY))
    faceRuler(p,surface,s,outerEyes,volume.inside,volume.turns)
    drawMouth(p,s,volume,small)
  }else{
  const halfMouth = (0.127 + 0.012 * style) * (1 - 0.657 * s.purse) * (s.planes?.mouthWidth ?? 1)
  const lip = (x: number) =>
    headLevels.lips +
    s.mouthTilt * 0.027 * x +
    (0.006 - 0.005 * style) * Math.cos(2.5 * x * Math.PI) * Math.exp(-x * x * 3) +
    s.smile * (0.061 - 0.011 * style) * x * x
  const mouth = (t: number, part: number) => {
    const x = t * 2 - 1,
      y = lip(x),
      v = Math.max(0, 1 - x * x) ** (1 - 0.44 * s.purse)
    return point(x * halfMouth, y + part * s.mouth * (0.036 + 0.015 * style) * v, 0.004)
  }
  const lipWidth = (s.planes?.mouthWidth ?? 1) * (1 - (planes ? .53*s.purse : 0))
  const lowerTurns:[P,P] = style < .5
    ? [[-.067*lipWidth,-.345-s.mouth*.027],[.051*lipWidth,-.349-s.mouth*.03]]
    : [[-.049*lipWidth,-.335-s.mouth*.048],[.043*lipWidth,-.335-s.mouth*.048]]
  p.pin('mouth-right',mouth(0,0))
  p.pin('mouth-left',mouth(1,0))
  p.pin('mouth-center',mouth(.5,0))
  p.pin('lip-upper',point(0,-.3))
  p.pin('lip-lower',point(0,-.338))
  p.pin('chin-front',point(0,-.445))
  faceRuler(p,surface,s,outerEyes,mouth,lowerTurns)
  const seam = sample(42, (t) => mouth(t, 1))
  mark('upper-lip', seam, { weight: small ? 0.78 : 1.23, lift: 0.006 })
  if (s.mouth > 0.02) {
    const lower = sample(42, (t) => mouth(t, -1))
    band('parted', transfer ? seam.map((p, i) => [p, lower[i]!]) : [seam, lower], {
      wrap: false,
      cap: false,
      color: style > 0.5 ? '#572d38' : '#713734',
      inkFill: features ? '#272032' : undefined,
      pen: 'thin',
    })
    if (!small && style > 0.5 && s.mouth > 0.46 && s.smile > 0.24) {
      const lipPatch = (
        id: string,
        a: number,
        b: number,
        edge: number,
        direction: number,
        height: number,
        color: string,
      ) => {
        const patch = sample(24, (t) => {
          const u = lerp(a, b, t),
            x = u * 2 - 1
          return [edge, edge + direction * height * Math.sin(Math.PI * t) ** 0.64].map((v) => {
            const q = mouth(u, v)
            return point(halfMouth * x, q[1], 0.009)
          })
        })
        band(id, patch, { wrap: false, cap: false, color, inkFill: features ? '#ffffff' : undefined, pen: false })
        mark(
          id + '-edge',
          patch.map((l) => l[1]!),
          { pen: 'thin', weight: 0.83, lift: 0.003 },
        )
      }
      lipPatch('teeth', 0.087, 0.911, 0.91, -1, 0.574, '#fff1cd')
      lipPatch('tongue', 0.276, 0.875, -0.932, 1, 0.607, '#cb5b4a')
    }
    if (!small) mark('lower-lip', lower, { pen: 'crease', lift: 0.004 })
  }
  if (!small && style < 0.5) {
    const crest: P[] = [
      [-0.116, lip(-0.92)],
      [-0.059, -0.293],
      [-0.028, -0.284],
      [0, -0.289],
      [0.028, -0.284],
      [0.06, -0.293],
      [0.12, lip(0.95)],
    ]
    draw(
      'cupid',
      crest.map(([x, y]) => [x * (1 - 0.657 * s.purse) * (s.planes?.mouthWidth ?? 1), y]),
      0.84,
      'crease',
    )
    draw(
      'lower-plane',
      [
        lowerTurns[0],
        [0, -0.355 - s.mouth * 0.028],
        lowerTurns[1],
      ],
      0.89,
      'crease',
    )
    draw(
      'chin-fold',
      [
        [-0.037, -0.395],
        [0, -0.401],
        [0.032, -0.398],
      ],
      0.69,
      'light',
    )
  }
  if (style >= 0.5) {
    if (!small)
      draw(
        'lower-plane',
        [
          lowerTurns[0],
          [0.006, -0.339 - s.mouth * 0.05],
          lowerTurns[1],
        ],
        0.79,
        'crease',
      )
    if (s.smile > 0.3)
      for (const sign of [-1, 1]) {
        const x = sign * halfMouth,
          y = lip(sign)
        draw(
          'smile',
          [
            [x - sign * 0.012, y - 0.006],
            [x, y],
            [x + sign * 0.006, y + 0.011],
          ],
          small ? 0.74 : 1.07,
          'line',
        )
      }
  }
  }
  if (s.hair !== 'none') {
    const swept = s.hair === 'swept'
    const curls = s.hair === 'coils'
    // Lift the hairline around the actual ear cup. Sample depth in a
    // horizontal section through the root. This follows a moved ear
    // through both profiles without changing the skull or the camera.
    const ear = planes && s.planes?.earForm === 'cup' ? earModel(planes, s.planes, 1) : undefined
    const room = ear?.section(.69)
    const rise = swept ? .063 : curls ? .079 : .031
    const hair = (t: number, k: number): V => {
      const u = Math.cos(t * tau),
        a = Math.sin(t * tau)
      let line =
        -0.209 +
        0.56 * clamp((u + 0.73) / 1.73) ** 1.23 -
        0.089 * gauss(Math.abs(u) - 0.48, 0.22) +
        (swept ? 0.043 * a : 0) + (s.planes?.character?.hairline??0)*clamp((u+.26)/1.26)
      if(ear && room) {
        const z = at(t,ear.origin[1])[2]*(1+rise)+.014*u
        const center = (room.front+room.back)*.5
        const half = (room.front-room.back)*.5
        const d = Math.abs(z-center)
        const fade = clamp((half+.108-d)/.111)
        const top = ear.top[1]+.024-.038*(d/(half+.029))**2
        const delta = top-line
        line += .5*(delta+Math.hypot(delta,.023))*fade*fade*(3-2*fade)
      }
      const back=s.hairNape===undefined?0:clamp((-u-.17)/.29)
      const wrap=back*back*(3-2*back)
      if(s.hairNape!==undefined)line=lerp(line,-s.hairNape+.084*a*a,wrap)
      const y = lerp(line, 0.499, k),
        [x, , z] = at(t, y)
      const lift = rise + 0.025 * Math.sin(k * Math.PI)
      const z0=z*(1+lift)+.014*u
      const rear=-.109-(.467+rise*.971)*Math.sqrt(Math.max(0,1-((y-.11)/.445)**2))*Math.max(0,-u)**.657
      const blend=wrap*clamp((.14-y)/.173)
      const sweep=blend*(1-clamp(k/.255))
      return [
        x * (1 + lift)+sweep*a*(.052+.028*clamp((y+.176)/.125)) + (swept ? 0.068 * k * k : 0),
        y + lift * (0.13 + 1.12 * k),
        lerp(z0,Math.min(z0,rear),blend)+.014*sweep,
      ]
    }
    // Put the extra stations at the hairline turns near the side planes.
    const cuts = range(56,i=>{
      const u = Math.cos((i+.5)*tau/56)
      return ear && u>-.75 && u<.22 ? [i/56,(i+1/3)/56,(i+2/3)/56] : [i/56]
    }).flat()
    const skin = sample(s.hairNape===undefined?13:26, (k) => cuts.map(t=>hair(t,k)))
    p.skin('hair', skin, { color: s.hairColor, cap: false, weight: 1 })
    if (curls) drawCoils(p, s, small, hair)
    if (swept) {
      // The front lock is a tapering sheet attached to the moving hair cap.
      // Its margin hides strokes on the cap and ends against the temple.
      const lock = (t: number, m: number) => {
        const turn = 0.114 - 0.241 * t + 0.035 * Math.sin(t * Math.PI) * m
        const y = 0.191 + 0.214 * Math.sin(t * Math.PI) + 0.011 * t - 0.113 * Math.sin(t * Math.PI) * m
        const pt = at(turn, y)
        return add(pt, [0, 0.007, 0.024 + (0.083 + 0.014 * Math.sin(m * Math.PI)) * Math.sin(t * Math.PI)])
      }
      p.skin(
        'forelock',
        sample(32, (t) => sample(7, (m) => lock(t, m))),
        { wrap: false, cap: false, color: s.hairColor, weight: 0.83 },
      )
      for (const m of [0.17, 0.27, 0.77])
        p.line(
          'sweep',
          sample(34, (t) => lock(0.05 + 0.84 * t, m)),
          { pen: 'thin', weight: 0.87, lift: 0.005 },
        )
    }
    for (let i = 0; i < 19; i++) {
      const start = i / 19
      if ((swept && (start < 0.135 || start > 0.74)) || (curls && (start < 0.22 || start > 0.78))) continue
      p.line(
        'hair-flow',
        sample(19, (t) => hair(start + (swept ? 0.15 : -0.034) * t, t * 0.83)),
        { pen: 'thin', weight: i % 4 ? 0.78 : 1.35, lift: 0.004 },
      )
    }
    p.line('hairline', close(skin[0]!), { weight: 0.87, lift: 0.004 })
  }
  p.measure('jaw-depth', depth(0, planes?.yAt(-.446)??-.446))
  p.measure('width', width(0.06) * 2)
}

/** Cluster broad masses first. Draw smaller arcs only on exposed ridges. */
function drawCoils(p: Part, s: FaceStyle, small: boolean, hair: (t: number, k: number) => V) {
  const shade = { color: s.hairColor, weight: 0.84 }
  const curl = (id: string, c: V, r: number, i: number) => {
    const shape = ellipsoid(
      p,
      id,
      c,
      [r, r * (0.87 + 0.2 * Math.abs(Math.cos(2 * i))), r * 0.89],
      shade,
      [i * 68, 6, 19 * Math.sin(i)],
      small ? 10 : 16,
    )
    for (const q of [0.09, 0.328, 0.559, 0.823]) {
      p.line(
        id + '-arc',
        sample(18, (t) => shape(0.24 + 0.49 * t, q + 0.116 * Math.cos(t * 3.68 + 0.12 * i))),
        { pen: 'crease', weight: 0.81, lift: 0.005 },
      )
      if (!small)
        p.line(
          id + '-curl',
          sample(13, (t) => shape(0.32 + 0.19 * Math.sin(t * 2.64 + 0.21 * i), q + 0.07 * t + 0.073)),
          { pen: 'thin', weight: 0.88, lift: 0.004 },
        )
    }
  }
  const base: V = [-0.038, 0.496, -0.394]
  p.pin('knot', base)
  ellipsoid(p, 'knot', base, [0.266, 0.263, 0.246], shade, O, small ? 12 : 24)
  for (let i = 0; i < 11; i++) {
    const t = (i / 11) * tau
    curl(
      'coil-' + i,
      add(base, [
        0.206 * Math.cos(t),
        0.052 + 0.175 * Math.sin(t),
        0.172 * Math.sin(t) - 0.098 * Math.cos(i),
      ]),
      0.115 + 0.025 * Math.cos(4 * i),
      i,
    )
  }
  const spiral = (sign: number): V[] => [
    [0.289 * sign, 0.289, 0.19],
    [0.324 * sign, 0.222, 0.193],
    [0.345 * sign, 0.16, 0.187],
    [0.365 * sign, 0.082, 0.142],
    [0.376 * sign, 0.029, 0.159],
    [0.353 * sign, -0.023, 0.185],
    [0.347 * sign, -0.059, 0.169],
    [0.36 * sign, -0.073, 0.14],
  ]
  for (const side of [-1, 1]) {
    const lock = spline(spiral(side), 4)
    sweep(p, 'temple', lock, (t) => [0.032 * (1 - 0.94 * t * t), 0.025 * (1 - 0.96 * t * t)], shade, Y, 8)
    p.line(
      'tendril',
      spline([
        [0.352 * side, 0.051, 0.151],
        [0.344 * side, 0.021, 0.206],
        [0.361 * side, -0.038, 0.207],
        [0.373 * side, -0.065, 0.186],
        [0.372 * side, -0.085, 0.156],
        [0.356 * side, -0.099, 0.166],
      ]),
      { pen: 'line', weight: 0.91 },
    )
    for (let i = 0; i < 6; i++) {
      const k = 0.127 + 0.053 * i
      p.line(
        'tease',
        sample(25, (t) => hair(side * (k - 0.023 * t), 0.038 + 0.81 * t)),
        { pen: 'thin', weight: i % 2 ? 0.63 : 1.24, lift: 0.003 },
      )
    }
  }
  for (let i = 0; i < 8; i++) {
    const q = (i - 4) / 29
    curl('fringe-' + i, add(hair(q, 0.071), [0, 0.029, 0.003]), 0.061 + 0.017 * Math.sin(i * 4), i)
  }
  if (!small)
    for (let i = 0; i < 8; i++) {
      const t = (i / 8) * tau,
        a = 0.26 + 0.026 * Math.sin(7 * t + 1)
      const arc = sample(24, (k) => {
        const u = t + 0.43 * Math.sin(k * 3.53)
        const r = a + 0.096 * (0.58 + 0.38 * Math.sin(9 * t)) * Math.sin(3.74 * k)
        return add(base, [
          r * Math.cos(u),
          0.016 + r * Math.sin(u),
          0.047 + 0.154 * Math.sin(u) - 0.067 * Math.cos(i),
        ])
      })
      p.line('flyaway', arc, { pen: 'crease', weight: 1.07, lift: 0.002 })
    }
  for (const v of [1, -1])
    p.line(
      'wisp',
      spline([
        [0.108 * v, 0.55, -0.38],
        [0.19 * v, 0.656, -0.39],
        [0.224 * v, 0.714, -0.334],
        [0.176 * v, 0.728, -0.277],
        [0.151 * v, 0.677, -0.282],
      ]),
      { pen: 'thin', weight: 1.32 },
    )
}
