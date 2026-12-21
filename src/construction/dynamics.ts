/** Stage an action in the pelvis frame. The actor supplies the proportions.
 * Gesture and exaggeration stay in joint space. Only the lens projects them.
 * The leading arm and the travelling knee are on opposite sides. */
import {motionPolicy} from './motion-policy'
import {z} from 'zod'
import {figureItem,figurePose,balanceOf,signOf,sides,type Figure,type Side} from './pose'
import {clamp,lerp,frame,type V} from './space'
export const beats=['sprint','recoil','point','akimbo','bound'] as const
export type Beat=typeof beats[number]
export const beatSchema=z.object({
  beat:z.enum(beats),lead:z.enum(['left','right']).default('right'),
  strength:z.number().finite().min(0).max(1).default(1),
}).strict()
export type BeatInput=z.input<typeof beatSchema>
export const accentScale={draft:0, light:.48, clear:.76, full:1, push:1.21}
export type Accent=keyof typeof accentScale
export type MotionRule=Record<'spine'|'reach'|'lift'|'trail',Accent>
export const quietMotion:MotionRule={spine:'draft',reach:'draft',lift:'draft',trail:'draft'}
export const normalMotion:MotionRule={spine:'clear',reach:'clear',lift:'clear',trail:'clear'}
type Arm=Figure['leftArm']
type Leg=Figure['leftLeg']
type Hand=Arm['hand']
const open:Partial<Hand>={cup:.18,spread:.95,bends:[[3,7,3],[7,9,4],[14,16,8],[21,18,8]],thumb:[12,38,14,9]}
const point:Partial<Hand>={cup:.41,spread:.18,bends:[[1,4,0],[51,86,25],[59,93,38],[66,92,44]],thumb:[38,37,33,16]}
const run:Partial<Hand>={cup:.62,spread:.05,bends:[[50,89,41],[57,94,51],[64,98,48],[71,94,48]],thumb:[47,42,41,24]}
const air:Partial<Hand>={cup:.08,spread:1.65,bends:[[-9,7,0],[-3,11,4],[11,18,16],[22,28,11]],thumb:[2,47,11,9]}
function assertFree(s:Figure){
 if(s.mount||sides.some(k=>{
    const a=s[`${k}Arm`],l=s[`${k}Leg`]
    return a.reach||l.reach||l.plant||a.hand.touch||a.hand.grasp
 }))throw Error('Choreograph a free figure before adding mounts, plants, reaches or hand contacts.')
}
const around=(a:number,b:number,t:number)=>clamp(lerp(a,b,t),-177,177)
const hinge=(q:number)=>clamp(q,0,153)
export function poseBeat(input:z.input<typeof figureItem>,request:BeatInput,rule:MotionRule=motionPolicy):Figure{
 const s=figureItem.parse(input)
 assertFree(s)
 const {beat,lead,strength}=beatSchema.parse(request)
 const sign=signOf(lead)
 const bias=(k:keyof MotionRule)=>(a:number,b:number)=>around(a,b,strength*accentScale[rule[k]])
 const spine=bias('spine'),arm=bias('reach'),lift=bias('lift'),trail=bias('trail')
 const ground=beat==='akimbo'||beat==='point'
 const stand=beat==='akimbo'
 const kick=beat==='bound'
 const fall=beat==='recoil'
 const pitch=ground?spine(0,stand?5:2):clamp(fall?spine(-18,-65):spine(kick?9:17,kick?34:61),-65,78)
 const twist=sign*(ground?spine(0,stand?13:-7):fall?spine(3,-12):spine(-4,-23))
 const tilt=sign*(ground?spine(-1,stand?-11:6):fall?spine(0,14):spine(0,-11))
 const lean=sign*(ground?spine(0,stand?6:2):fall?spine(-2,-9):spine(0,5))
 const head:V=ground?[sign*spine(stand?6:19,stand?39:60),spine(0,stand?9:-5),-tilt*.59]:
   fall?[sign*spine(7,35),spine(3,23),-tilt*.79]:[sign*spine(12,kick?32:31),-pitch*.79,tilt*.12]
 const makeArm=(k:Side):Arm=>{
   const first=k===lead
   const a=s[`${k}Arm`]
   function set(swing:number,spread:number,bend:number,swivel:number,pronation:number,f:Partial<Hand>,wrist:V=[0,0,0]):Arm{
     return {...a,handDetail:'full',spread,swing:clamp(swing,-173,173),bend:hinge(bend),swivel,pronation,
             wrist,shrug:0,hand:{...a.hand,...f}}
   }
   if(ground){
     if(first&&!stand)return set(0,arm(79,84),arm(17,6),36,88,point,[0,-4,5*sign])
     const d=signOf(k)
     const hand=set(1,arm(26,44),arm(79,92),arm(51,74),93,open,[d*7,-11,9*d])
     const width=s.hips*(s.physique?.pelvis??(s.physique?.template==='female'?1.09:1))
     hand.reach={target:[d*(width*.49+.113),.443*s.heads/7.5,.22*s.build],
        pole:[d*1.81,s.heads*.138,arm(-.83,-.177)]}
     return hand
   }
   if(fall)return first?
     set(pitch+arm(67,110),arm(15,7),arm(57,21),-30,49,air,[0,-13,0]):
     set(pitch+arm(56,103),arm(19,28),arm(44,15),27,91,open,[0,16,0])
   if(kick)return first?
     set(pitch+arm(38,73),arm(24,6),arm(38,6),27,102,air,[0,9,0]):
     set(pitch+arm(-32,-81),arm(24,20),arm(76,29),62,33,open)
   return first?
     set(pitch+arm(24,48),arm(19,-8),arm(91,91),arm(8,17),26,run,[0,3,0]):
     set(pitch+arm(-45,-115),arm(19,17),arm(49,56),arm(0,14),51,run)
 }
 const makeLeg=(k:Side):Leg=>{
   const front=k!==lead,d=signOf(k)
   const l=s[`${k}Leg`]
   const set=(swing:number,bend:number,stance:number,ankle:number,yaw:number,swivel=0):Leg=>
     ({...l,swing,bend:hinge(bend),stance,swivel,foot:[yaw*d,ankle,0]})
   if(ground){
     // Equal legs and a level pelvis keep both foot pads on the same plane.
     const spread=(stand?trail:lift)(3,stand?18:24)
     const flex=trail(7,stand?10:16)
     return set(flex*.5,flex,spread,0,front?19:27)
   }
   if(fall)return front?
     set(lift(18,53),lift(65,141),lift(7,29),lift(32,73),17,-16):
     set(trail(5,-12),trail(28,81),trail(8,22),trail(20,77),13,17)
   if(kick)return front?
     set(lift(34,96),lift(59,69),lift(9,30),lift(16,27),9,-8):
     set(trail(-18,-55),trail(50,26),trail(9,32),trail(35,77),14)
   return front?
     set(lift(48,68),lift(67,154),lift(6,10),lift(7,66),7,4):
     set(trail(2,-43),trail(91,19),trail(9,11),trail(64,87),13)
 }
 const posed=figureItem.parse({...s,phase:ground?'held':'airborne',support:ground?'both':'none',
  forward:pitch,twist,head,lean,ribTilt:tilt,hipTilt:ground?0:sign*spine(0,fall?9:-7),
  pelvicPitch:ground?3:fall?spine(-5,-23):spine(6,kick?17:27),
  leftArm:makeArm('left'),rightArm:makeArm('right'),leftLeg:makeLeg('left'),rightLeg:makeLeg('right')})
 if(ground){
    if(Math.abs(s.rotate[1])+Math.abs(s.rotate[2])>1e-7)throw Error('A planted gesture needs an upright root. Tilt the camera instead.')
    const world=frame(s.at,s.rotate,s.scale)
    const floor=balanceOf(figurePose(s),'both',world.point).floor
    const next=balanceOf(figurePose(posed),'both',world.point)
    posed.at=[s.at[0],s.at[1]+floor-next.floor,s.at[2]]
 }
 return posed
}
