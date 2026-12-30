import {segmentSpec,segmentLengths} from './force/segments'
import {routeSchema} from './force/flow'
import {bearingSchema,contact,loadRange,plane,supportMargin} from './force/support'
import {lumbarCurve} from './lumbar'
import {trunkSections} from './trunk-sections'
import {physiqueSchema,bodyMeasures} from './proportions'
import {pelvicBasin} from './pelvis'
import { z } from 'zod'
import {
  type V,
  type P,
  placement,
  num,
  vec,
  add,
  sub,
  mul,
  mix,
  norm,
  turn,
  rotate,
  rad,
  perpendicular,
  dist,
  dot,
  cross,
  X,
  length,
  clamp,
  det,
  frame,
  Y,
  O,
} from './space'
import {armDirection,shoulderFrame,type Girdle} from './girdle'
import {neckStyle,carryHead,neckModel} from './cervical'
import {designSurface} from './profile-form'
import { faceStyle } from './head'
import { handStyle, footStyle, footSkeleton } from './extremities'
import { anatomy, mannequin, type Landmark } from '../illustration/mannequin'
import { hex } from '../illustration/art'

const bend = num.min(0).max(161),
  angle = num.min(-180).max(180)
const reachSchema = z.object({ target: vec, pole: vec }).strict()
const arm = z
  .object({
    spread: angle.default(14),
    raise: z.object({
       elevation:num.min(0).max(180),
       plane:num.min(-90).max(135).default(0),
    }).strict().optional(),
    swing: angle.default(4),
    bend: bend.default(16),
    swivel: angle.default(0),
    pronation: angle.default(55),
    shrug: num.min(-0.2).max(0.4).default(0),
    reach: reachSchema.optional(),
    wrist: vec.default([0, 0, 0]),
    handDetail: z.enum(['compact','full']).optional(),
    hand: handStyle.omit({ side: true }).extend({ color: hex.optional() }).default({}),
  })
  .strict()
const leg = z
  .object({
    stance: num.min(-70).max(102).default(5),
    swing: angle.default(3),
    bend: bend.default(6),
    swivel: angle.default(0),
    reach: reachSchema.optional(),
    plant: z
      .object({ at: vec, pole: vec, pad: z.enum(['heel', 'ball', 'outer']).default('ball') })
      .strict()
      .optional(),
    foot: vec.default([0, 0, 0]),
    toes: footStyle.shape.toes,
  })
  .strict()
export const figureItem = z
  .object({
    ...placement,
    type: z.literal('figure'),
    story: z.string().trim().min(1).max(180).default('Standing at rest'),
    phase: z.enum(['held', 'anticipation', 'travel', 'airborne']).default('held'),
    support: z.enum(['auto', 'left', 'right', 'both', 'none']).default('auto'),
    rhythm:z.object({path:routeSchema,leg:z.enum(['left','right']).optional()}).strict().optional(),
    bearing: bearingSchema.optional(),
    balance: z.boolean().default(true),
    heads: num.min(5).max(9).default(7.5),
    physique: physiqueSchema.optional(),
    segments: segmentSpec.optional(),
    build: num.min(0.68).max(1.34).default(1),
    shoulders: num.min(1.1).max(2.45).default(1.66),
    hips: num.min(0.85).max(2.1).default(1.32),
    hipTilt: num.min(-39).max(39).default(0),
    pelvicPitch: num.min(-45).max(45).default(3),
    lean: num.min(-72).max(72).default(0),
    forward: num.min(-65).max(100).default(0),
    twist: angle.default(0),
    ribTilt: num.min(-40).max(40).default(0),
    neck: neckStyle.optional(),
    head: vec.default([0, 0, 0]),
    faceDetail: z.enum(['compact', 'portrait']).default('compact'),
    face: faceStyle.omit({ color: true }).default({}),
    color: hex.default('#ddb593'),
    leftArm: arm.default({}),
    rightArm: arm.default({}),
    leftLeg: leg.default({}),
    rightLeg: leg.default({}),
    bundles: z
      .array(z.string().regex(/^[a-z][a-z0-9-]{0,60}$/))
      .min(1)
      .max(96)
      .optional(),
    muscleView: z.enum(['surface', 'through']).default('surface'),
    muscles: z.enum(['rhythm', 'shape', 'volume']).default('shape'),
    finish: z.enum(['masses', 'figure', 'planes']).default('figure'),
    garment: z.enum(['study', 'unitard', 'tunic']).default('study'),
    fabric: hex.default('#327682'),
    belt: z
      .object({ color: hex, trim: hex.optional(), width: num.min(0.025).max(0.16).default(0.089) })
      .strict()
      .optional(),
    facings: z
      .object({ inset: hex, lapel: hex, trim: hex, point: num.min(0.34).max(0.81).default(0.564) })
      .strict()
      .optional(),
    tunic: z
      .object({ flare: num.min(0).max(0.47).default(0.134), trail: num.min(0).max(0.9).default(0) })
      .strict()
      .optional(),
    trim: hex.optional(),
    shoes: footStyle.shape.shoe,
    sockets: z
      .array(z.object({ id: placement.id, level: num.min(-0.177).max(1.175), turn: num }).strict())
      .max(20)
      .default([]),
    handSize: num.min(0.53).max(1.16).default(0.79),
    footSize: num.min(0.66).max(1.47).default(1),
  })
  .strict()
export type Figure = z.infer<typeof figureItem>
export type Side = 'left' | 'right'
export const sides = ['left', 'right'] as const
export const signOf = (key: Side) => (key === 'left' ? 1 : -1)
type Chain = { root: V; joint: V; tip: V; bend: number; residual: number; normal: V }
/** Solve in the plane of the target and pole, preserving both lengths.
 * Reach and pole are points in the pelvis frame. Return the miss explicitly. */
export function reachChain(root: V, target: V, pole: V, upper: number, lower: number, limit = 161): Chain {
  if (!Number.isFinite(upper + lower + limit) || upper <= 0 || lower <= 0 || limit <= 0 || limit > 180)
    throw Error('Invalid chain lengths or bend limit')
  const distance = dist(root, target)
  const n = distance < 1e-8 ? mul(Y, -1) : norm(sub(target, root))
  const u = perpendicular(n, sub(pole, root))
  const min = Math.sqrt(Math.max(1e-12, upper ** 2 + lower ** 2 + 2 * upper * lower * Math.cos(limit * rad)))
  const t = clamp(distance, min, upper + lower)
  const x = (upper ** 2 + t ** 2 - lower ** 2) / (2 * t),
    y = Math.sqrt(Math.max(0, upper ** 2 - x * x))
  const joint = add(add(root, n, x), u, y),
    tip = add(root, n, t)
  const bend = Math.acos(clamp((t * t - upper * upper - lower * lower) / (2 * upper * lower), -1, 1)) / rad
  return { root, joint, tip, bend, residual: dist(tip, target), normal: u }
}
function chain(
  root: V,
  a: V,
  f: V,
  upper: number,
  lower: number,
  bend: number,
  swivel: number,
  reach?: z.infer<typeof reachSchema>,
): Chain {
  if (reach) return reachChain(root, reach.target, reach.pole, upper, lower)
  const axis = norm(a),
    n = turn(perpendicular(axis, f), axis, swivel)
  const joint = add(root, axis, upper),
    d = add(mul(axis, Math.cos(bend * rad)), n, Math.sin(bend * rad))
  return { root, joint, tip: add(joint, d, lower), bend, normal: mul(n, -1), residual: 0 }
}
export function figurePose(s: Figure) {
  const m=bodyMeasures(s.physique)
  const ribSpan=s.shoulders*m.cage
  const spec=s.neck??(s.face.planes||s.physique||s.leftArm.raise||s.rightArm.raise?neckStyle.parse({}):undefined)
  const neckSpec=spec?{...spec,width:spec.width*m.neck}:undefined
  if(s.physique)s={...s,shoulders:s.shoulders*m.shoulders,hips:s.hips*m.pelvis}
  const under=s.face.planes?designSurface(s.face.planes,{...s.face,color:s.color}):undefined
  const upperHeight = s.heads / 2 - (neckSpec?1.389:1.51),
    lengths = segmentLengths(s)
  const chestAngles: V = [s.twist, s.forward, s.ribTilt + s.lean],
    hipAngles: V = [0, s.pelvicPitch, s.hipTilt]
  const up = (h: number) => rotate([0, h, 0], [0, s.forward, s.lean])
  // Turn the cage as a unit above the flexible lumbar segment.
  const arc=s.physique?lumbarCurve(hipAngles,chestAngles,upperHeight):undefined,
    original = s.physique?add(up(upperHeight*.412),rotate([0,upperHeight*.588,0],chestAngles)):up(upperHeight),
    shoulders = arc?mix(original,arc.shoulders,arc.weight):original,
    ribs = s.physique?add(shoulders,rotate([0,-upperHeight*.297,.034],chestAngles)):
      add(up(upperHeight * 0.703), rotate([0, 0, 0.034], chestAngles))
  const chest = frame(ribs, chestAngles),
    basin = frame(O, hipAngles),
    girdle = frame(shoulders, chestAngles)
  const pelvic=s.physique?pelvicBasin(basin,s.hips,s.build,m):undefined
  const mounted=neckSpec&&carryHead(girdle,neckSpec,s.head,under)
  const headAngles = mounted?.angles??add(chestAngles, s.head),
    headCenter = mounted?.at??add(add(shoulders, up(0.56)), rotate([0, 0.45, 0.107], headAngles))
  const head = frame(headCenter, headAngles)
  const j: Record<string, V> = {
    pelvis: O,
    ribcage: ribs,
    skull: headCenter,
    neck: add(shoulders, up(0.367)),
    crown: head.point([0, 0.5, 0]),
    nose: head.point([0, -0.18, 0.49]),
    chin: head.point([0, -0.5, 0.265]),
    cranialNotch: head.point([0, -0.22, -0.267]),
    c7: girdle.point([0, 0.19, -0.244]),
    notch: girdle.point([0, -0.012, 0.274]),
    manubrium: girdle.point([0, -0.159, 0.357]),
    sternum: chest.point([0, 0.042, 0.461 * s.build*m.chestDepth]),
    xiphoid: chest.point([0, -0.223, 0.413 * s.build*m.chestDepth]),
    navel: add(up(upperHeight * 0.276), rotate([0, 0, 0.346 * s.build], mul(chestAngles, 0.58))),
    pubis: pelvic?.front??basin.point([0, -0.327, 0.274 * s.build]),
    sacrum: pelvic?.sacrum??basin.point([0, 0.153, -0.366 * s.build]),
    lumbar: add(up(upperHeight * 0.35), rotate([0, 0, -0.316 * s.build], mul(chestAngles, 0.5))),
    thoracic: chest.point([0, 0.122, -0.475 * s.build]),
    cervical: add(shoulders, up(0.39)),
    hipCenter: O,
  }
  if(arc){
    const move=(name:string,t:number,offset:number)=>{
      const v=add(arc.center(t),rotate([0,0,offset*s.build],arc.orientation(t)))
      j[name]=mix(j[name]!,v,arc.weight)
    }
    move("lumbar",.35,-.316)
    move("navel",.276,.346)
  }
  const backSurface=neckSpec?{height:upperHeight,sections:trunkSections(ribSpan,s.hips,!!s.physique,s.build,m)}:undefined
  const limbs = Object.fromEntries(
    sides.map((key) => {
      const sign = signOf(key),
        a = key === 'left' ? s.leftArm : s.rightArm,
        l = key === 'left' ? s.leftLeg : s.rightLeg
      const reachElevation = a.reach
        ? clamp((a.reach.target[1] - shoulders[1] + 0.52) / 2)
        : clamp((Math.abs(a.spread) + Math.abs(a.swing) * 0.4 - 28) / 115)
      const dir=armDirection(sign,a)
      const upper=girdle.vector(dir.upper),forward=girdle.vector(dir.forward)
      let cap=neckSpec&&shoulderFrame(girdle,s.shoulders,s.build,sign,a,undefined,backSurface)
      const hip=pelvic?.[key].socket??basin.point([sign*s.hips*.319,0,0])
      const solve=(q:V)=>chain(q,upper,forward,lengths.upperArm,lengths.forearm,a.bend,sign*a.swivel,a.reach)
      let arm=solve(cap?.shoulder??girdle.point([sign*s.shoulders*.5,reachElevation*.218+a.shrug,.04*Math.sin(a.swing*rad)]))
      if(cap&&a.reach){
         // A folded arm may have the wrist above the head while the
         // elbow is low. Orient the shoulder from the solved humerus.
         // Damping keeps the pole stable near maximum extension.
         let aim=norm(sub(arm.joint,arm.root))
         let best={cap,arm,error:Infinity}
         for(let i=0;i<22;i++){
            const next=shoulderFrame(girdle,s.shoulders,s.build,sign,a,aim,backSurface)
            const trial=solve(next.shoulder)
            const axis=norm(sub(trial.joint,trial.root))
            const error=dist(aim,axis)
            if(error<best.error)best={cap:next,arm:trial,error}
            if(error<1e-6)break
            aim=norm(mix(aim,axis,.647))
         }
         cap=best.cap
         arm=best.arm
      }
      const shoulder=arm.root
      const shrug=cap?.shrug??reachElevation*.218+a.shrug
      const thigh = rotate([0, -1, 0], [0, -l.swing, sign * l.stance])
      const back = rotate([0, 0, -1], [0, -l.swing, sign * l.stance])
      const pads = footSkeleton(footStyle.parse({ side: key, load: 1, toes: l.toes }))
      const plant = l.plant
      if (plant && l.reach) throw Error('Choose a planted pad or an ankle target on the ' + key + ' leg')
      // Invert the oriented foot transform first. A pivot on the ball of
      // the foot must never be substituted for the ankle center.
      const pivot = plant?.pad === 'heel' ? pads.heel : plant?.pad === 'outer' ? pads.outer : pads.inner
      const target = plant
        ? { target: add(plant.at, rotate(pivot, l.foot), -s.footSize), pole: plant.pole }
        : l.reach
      const leg = chain(hip, thigh, back, lengths.thigh, lengths.shin, l.bend, sign * l.swivel, target)
      const foot = frame(leg.tip, l.foot, s.footSize)
      const keys: Record<string, V> = {
        Shoulder: shoulder,
        Elbow: arm.joint,
        Wrist: arm.tip,
        Hip: hip,
        Knee: leg.joint,
        Ankle: leg.tip,
        Heel: foot.point(pads.heel),
        Ball: foot.point(pads.inner),
        Outer: foot.point(pads.outer),
        Foot: foot.point(pads.toes[0]!.joints[2]!),
        Acromion:cap?.acromion?? add(shoulder, girdle.vector([-sign * 0.014, 0.122, -0.061])),
        CapePin:cap?.cape?? girdle.point([sign * s.shoulders * 0.406, shrug + 0.056, -0.311]),
        Scapula:cap?.scapula?? girdle.point([sign * (s.shoulders * 0.225 + 0.079 * reachElevation), shrug - 0.42, -0.299]),
        Blade:cap?.blade?? girdle.point([sign * (s.shoulders * 0.219 + 0.18 * reachElevation), shrug - 0.762, -0.339]),
        CostalArch: chest.point([sign * ribSpan * 0.298*m.lowerRibs, -0.474, 0.243 * s.build*m.chestDepth]),
        ASIS: pelvic?.[key].asis??basin.point([sign * s.hips * 0.331, 0.246, 0.275 * s.build]),
        PSIS: pelvic?.[key].psis??basin.point([sign * 0.204, 0.224, -0.322 * s.build]),
        Crest: pelvic?.[key].crest??basin.point([sign * s.hips * 0.453, 0.356, 0.049]),
        Trochanter: pelvic?add(mix(hip,leg.joint,.061),basin.vector([sign*.165*s.hips,.063,.011])):basin.point([sign * s.hips * 0.486, -0.018, 0.023]),
      }
      for (const [name, q] of Object.entries(keys)) j[key + name] = q
      return [key, { arm, leg, shrug,cap }]
    }),
  ) as Record<Side, { arm: Chain; leg: Chain; shrug: number; cap?: Girdle }>
  const cervical=neckSpec&&neckModel(neckSpec,girdle,s.head,under,{
     left:j.leftAcromion!,right:j.rightAcromion!,lift:[limbs.left.shrug,limbs.right.shrug],
     span:s.shoulders,build:s.build,carriage:[limbs.left.cap!,limbs.right.cap!],
  })
  if(cervical){
    j.cranialNotch=cervical.occiput
    j.c7=cervical.c7
    j.notch=cervical.notch
    j.cervical=cervical.axis(.51)
    j.neck=cervical.axis(.425)
    if(under){
      j.nose=head.point(under.point(0,under.tip))
      j.chin=head.point(under.motor.seat)
    }
  }
  const spine = [j.sacrum!, j.lumbar!, j.thoracic!, j.c7!, j.cranialNotch!]
  const angles = { chest: chestAngles, pelvis: hipAngles, head: headAngles }
  return { joints: j, arc, cervical,pelvic,measures:m,dimensions:s,ribSpan, limbs, spine, angles, head, chest, girdle, basin, up, upperHeight }
}
export type Pose = ReturnType<typeof figurePose>
/** Transport the elbow axis with the hinge plane. Choosing the X sign
 * in chest coordinates makes the forearm turn over at shoulder height.
 * A straight arm retains its pole, even when the bend approaches zero. */
export function limbAcross(p:Pose,side:Side,arm:boolean){
  const c=p.limbs[side][arm?'arm':'leg']
  const upper=norm(sub(c.joint,c.root)),lower=norm(sub(c.tip,c.joint))
  const plane=cross(upper,lower)
  if(p.cervical){
     const axis=length(plane)>1e-6?mul(plane,-1):cross(upper,c.normal)
     return mul(norm(axis),arm?1:-1)
  }
  const across=arm?p.girdle.vector(X):X
  const relative=length(plane)>.08?norm(plane):perpendicular(upper,across)
  return mul(relative,dot(relative,across)<0?-1:1)
}
export function convexHull(points: P[]) {
  const sorted = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1])
  if (sorted.length < 3) return sorted
  const half = (pts: P[]) => {
    const result: P[] = []
    for (const p of pts) {
      while (result.length > 1 && det(result[result.length - 2]!, result[result.length - 1]!, p) <= 0)
        result.pop()
      result.push(p)
    }
    return result.slice(0, -1)
  }
  return [...half(sorted), ...half(sorted.reverse())]
}
/** A drawing diagnostic, not a dynamics simulation. Evaluate gravity in
 * the world frame after the full placement, including a rolled torso. */
export function balanceOf(pose: Pose, support: Figure['support'] = 'auto', world: (p: V) => V = (q) => q) {
  const j = Object.fromEntries(Object.entries(pose.joints).map(([k, v]) => [k, world(v)]))
  const pads = (key: Side) => ['Heel', 'Ball', 'Outer'].map((n) => j[key + n]!)
  const floor = Math.min(...sides.flatMap(pads).map((v) => v[1]))
  const active = sides.filter(
    (key) =>
      support === 'both' ||
      support === key ||
      (support === 'auto' && pads(key).some((p) => p[1] <= floor + 0.055 * dist(j.pelvis!, j.skull!))),
  )
  const vertices = active.flatMap(pads)
  const feet=vertices.map(plane)
  const scale=dist(world(O),world(Y))
  const prop=support==='none'?undefined:contact(pose,world,scale)
  const hull=convexHull(prop?.counts?[...feet,...prop.footprint]:feet)
  const components: [V, number][] = [
    [j.skull!, 0.08],
    [j.ribcage!, 0.32],
    [j.pelvis!, 0.18],
  ]
  for (const k of sides) {
    for (const [a, b, w] of [
      ['Hip', 'Knee', 0.105],
      ['Knee', 'Ankle', 0.048],
      ['Ankle', 'Foot', 0.014],
      ['Shoulder', 'Elbow', 0.023],
      ['Elbow', 'Wrist', 0.016],
      ['Wrist', 'Wrist', 0.004],
    ] as const)
      components.push([mix(j[k + a]!, j[k + b]!), w])
  }
  const center = components.reduce((sum, [q, w]) => add(sum, q, w), O)
  const drop: V = [center[0], floor, center[2]]
  const margin=supportMargin(hull,plane(drop))
  const bearing=prop&&{...prop,without:supportMargin(convexHull(feet),plane(drop)),
    share:prop.counts?loadRange(feet,prop.footprint,plane(drop)):null}
  const triangle = [j.leftBall!, j.navel!, j.rightBall!]
  const pinch = sides.map((k) => dist(j[k + 'CostalArch']!, j[k + 'Crest']!))
  return {
    ...(bearing?{bearing}:{}),
    active,
    floor,
    center,
    drop,
    hull,
    margin,
    triangle,
    pinch:
      Math.abs(pinch[0]! - pinch[1]!) < 0.025 * scale ? 'even' : pinch[0]! < pinch[1]! ? 'left' : 'right',
    state: margin == null ? 'unsupported' : margin < 0 ? 'outside' : 'within',
  }
}
/** Transfer the existing Anatomy model to the editable reach controls, in
 * head units. The old camera faces -Z. Reflect once at the import boundary. */
export function fromAnatomy(input: z.input<typeof anatomy>): z.input<typeof figureItem> {
  const r = anatomy.parse(input),
    model = mannequin('source', { ...r, mode: 'hidden' })
  const old = (model.controls as { joints: Record<string, Landmark> }).joints
  const local = (name: string): V => {
    const q = sub(old[name]!.world, old.pelvis!.world)
    return turn([q[0], q[1], -q[2]], Y, r.yaw)
  }
  const goal = (key: Side, limb: 'Arm' | 'Leg') => ({
    reach: {
      target: local(key + (limb === 'Arm' ? 'Wrist' : 'Ankle')),
      pole: local(key + (limb === 'Arm' ? 'Elbow' : 'Knee')),
    },
  })
  return {
    type: 'figure',
    id: 'actor',
    heads: r.heads,
    shoulders: clamp(r.shoulders, 1.1, 2.45),
    hips: clamp(r.hips, 0.85, 2.1),
    build: clamp(r.build, 0.68, 1.34),
    rotate: [-r.yaw, 0, 0],
    lean: r.lean,
    twist: -r.twist,
    head: [-r.headTurn, 0, 0],
    leftArm: goal('left', 'Arm'),
    rightArm: goal('right', 'Arm'),
    leftLeg: goal('left', 'Leg'),
    rightLeg: goal('right', 'Leg'),
  }
}

