/** Action space is the set, the chest or the prop. No action takes a
 * lens, screen coordinate, actor-specific drawing or scene number. */
import {type V,add,sub,turn,mix,lerp,Y,dot,norm,rad} from '../space'
import {stage,type LifeInput,type Basis} from '../life/model'
import {type LifeSide} from '../life/cues'
import {chestFrame} from '../life/surface'
import {type Character,type HandSpec,type Joint} from '../handoff/hand'
import {apply,change,spin} from '../handoff/geometry'
import {receivingPose} from '../handoff/grip'
import {connectArm} from '../handoff/reach'
import {type Position,type Free,windSupport,windingPose,attached,between} from '../winding/grip'
import {workingElbow,type WorkingPose} from '../winding/reach'
import {type Placement} from '../travel/course'
import {swingHand,type Arc} from '../travel/runner'
import {type Probe,envelope,limbProbes} from '../contact/envelope'
import {freeArc,carryArc,metalProbes} from '../contact/route'
import {reachChain} from '../pose'
import {shoulderPivot} from '../life/shoulder'
import type {ArmSeat} from '../handoff/load'
import {cue} from '../winding/timing'

type End<G extends 'shaft'|'bow'>={actor:Character,grip:G}
type Timing={prop:'clock-key',meet:number,close:number,transfer:number,release:number,clear:number}
export type Exchange=Timing&{give:End<'shaft'>,take:End<'bow'>}
export type HandBack=Timing&{give:End<'bow'>,take:End<'shaft'>}
export type ExchangePlan=Exchange|HandBack
export const holds={shaft:{side:'left',parts:['palm','index','middle','ring','little','thumb']},
  bow:{side:'right',parts:['thumb','index','middle']}} as const
export function exchange(x:ExchangePlan,t:number){
  const {meet,close,transfer,release,clear,give,take}=x
  if(give.actor===take.actor||give.grip===take.grip||!(meet<close&&close<transfer&&transfer<release&&release<clear)
    ||!Number.isFinite(t)||!Number.isFinite(meet)||!Number.isFinite(clear))
    throw Error('Use two actors and order the five handoff events')
  const fraction=(a:number,b:number)=>cue(t,[a,0],[b,1])
  const back=take.grip==='shaft'
  const share=fraction(close,transfer)
  const open=back?fraction(transfer,release):1-fraction(meet,close)
  const cradle=back?fraction(meet,close):1-fraction(transfer,release)
  const state=t<meet?'offer':t<close?'close':t<transfer?'share':t<release?'unload':t<clear?'withdraw':'carry'
  return {state,share,open,cradle,away:fraction(release,clear),
    outgoing:{...give,side:holds[give.grip].side,load:1-share},
    incoming:{...take,side:holds[take.grip].side,load:share}}
}
export type Support=ReturnType<typeof exchange>
export const within=(world:Position,p:Placement):Position=>({
  center:p.local(world.center),basis:change(world.basis,v=>turn(v,Y,-p.yaw))})
export const onStage=(pose:Position,p:Placement):Position=>({
  center:p.world(pose.center),basis:change(pose.basis,p.vector)})
export const pointAt=({center,basis}:Position)=>(v:V)=>add(center,apply(basis,v))
/** Separate the cue for the carried prop from the shape of the hand. */
export function carry(job:LifeInput,offset:V,rotation:V){
  const chest=chestFrame(job.pose)
  const center=add(job.pose.points.waist!,apply(chest,offset))
  const basis=change(spin(rotation),p=>apply(chest,p))
  return carryArc(job,envelope(stage(job)),center,basis)
}
export function gesture(job:LifeInput,side:LifeSide,arc:Arc,avoid:Probe[]=[]){
  // At rest a fingertip can hang below the torso envelope. Follow the
  // actual thigh from the shaped hip through the trouser leg.
  const v=stage(job),{a,b}=v.limb(side,'Leg')
  const thigh=v.measure.thigh+.053,shaft=v.measure.lowerThigh+.047
  const guards=[.011,.138,.269,.401,.529,.65,.79].map(t=>({
    part:side+' thigh',at:mix(a,b,t),r:lerp(thigh*1.061,shaft*1.05,cue(t,[.18,0],[.621,1]))
  }))
  return freeArc(job,envelope(v),side,arc,swingHand(job.actor,side,arc.curl),[...guards,...avoid])
}
export type MovingHand=Free&{spec:HandSpec}
export function approach(actor:Character,hold:'shaft'|'bow',prop:Position,offset:V):MovingHand{
  const loose=hold==='bow'?windingPose(1,0,actor):receivingPose(0,0,actor)
  const spec={...loose,wrist:add(loose.wrist,offset)}
  return {...attached(spec,prop),spec}
}
/** Interpolate in joint angles. Neither hand is scaled or sheared.
 * For wide rotations use a waypoint so both axes have a short path. */
export function relax(from:MovingHand,to:MovingHand,t:number,arc:V=[0,0,0]):MovingHand{
  if(from.spec.side!==to.spec.side||from.spec.size!==to.spec.size)throw Error('Change one hand at a time')
  if(t<=0)return from
  if(t>=1)return to
  const q=between(from,to,t)
  const wrist=add(q.wrist,arc,4*t*(1-t))
  const bend=(a:Joint,b:Joint)=>a.map((v,i)=>lerp(v,b[i]!,t)) as Joint
  const a=from.spec,b=to.spec
  const spec:HandSpec={...a,wrist,basis:q.basis,thumb:bend(a.thumb,b.thumb),cup:lerp(a.cup,b.cup,t),
    fingers:a.fingers.map((f,i)=>bend(f,b.fingers[i]!)) as HandSpec['fingers']}
  return {spec,wrist,basis:q.basis}
}
export type HandMove={hand:MovingHand,pole?:V,follow?:number}
type Action={prop:Position,load:Support,other:Arc|HandMove,release?:HandMove,avoid?:boolean,pole?:V,follow?:number}
/** Rotate the elbow on its exact circle, keeping both ends fixed.
 * Moving the prop to clear a sleeve would break the other grip. The
 * outer check still has to pass against the actual cloth triangles. */
export function elbowRoom(job:LifeInput,seat:ArmSeat,pole:V){
  const {wrist,frame:basis}=seat,side=seat.hand.spec.side
  const {joint}=shoulderPivot(job.pose,side).at(wrist,'follow')
  const lengths=job.pose.lengths[side==='left'?'leftArm':'rightArm']
  const elbow=reachChain(joint,wrist,pole,...lengths).joint
  const axis=norm(sub(wrist,joint)),body=envelope(stage(job))
  const sign=side==='left'?1:-1
  function pose(angle:number){
    const b=add(joint,turn(sub(elbow,joint),axis,angle*sign))
    const gap=Math.min(...limbProbes(body.ama,{wrist,basis,pole:b},[],body.sena).map(k=>body.gap(k.at,k.r)))
    const cosine=dot(basis.y,norm(sub(wrist,b)))
    return {pole:b,gap,cosine}
  }
  const start=pose(0)
  if(start.gap>=.046)return pole
  const aim=.009+Math.max(0,start.gap+.028)**2/.148
  let best=start,lo=0,hi=0
  for(let a=3;a<=66;a+=3){
    const q=pose(a)
    if(q.gap>=aim||q.cosine<Math.cos(41*rad)){hi=a;break}
    if(q.gap>best.gap){lo=a;best=q}
  }
  if(hi>lo)for(let i=0;i<14;i++){
    const a=(lo+hi)*.5,q=pose(a)
    if(q.gap>=aim||q.cosine<Math.cos(41*rad))hi=a
    else lo=a
    if(q.gap>=start.gap&&q.cosine>=Math.cos(41*rad))best=q
  }
  return best.pole
}
/** While supported, solve from the prop back through the wrist. When
 * free the arm can return to its own swing. Both use the same shoulder. */
export function perform(job:LifeInput,{prop,load,other,release,avoid=true,pole:bearing,follow}:Action):WorkingPose{
  const task=job.actor===load.incoming.actor?load.incoming:load.outgoing
  const bow=task.grip==='bow'
  if(task.actor!==job.actor)throw Error('Actor is outside this exchange')
  if(release&&task.load>0)throw Error('Cannot detach a supporting hand')
  const move='hand' in other?other:undefined
  const free='hand' in other?other.hand:gesture(job,bow?'left':'right',other,avoid?metalProbes(pointAt(prop)):[])
  const grip=windSupport({...prop,share:bow?1:0,bearing:0,resistance:0,partner:1-task.load,
    open:load.open,cradle:load.cradle,left:bow?free:release?.hand,right:bow?release?.hand:free},job.actor)
  function join(input:LifeInput,side:LifeSide){
    const seat=grip[side]
    const motion=side===task.side?release??(bearing?{pole:bearing,follow}:undefined):move
    if(side!==task.side&&!motion&&'pole' in free)return connectArm(input,seat,free.pole as V)
    const preferred=workingElbow(input,seat)
    const pole=motion?.pole?mix(preferred,motion.pole,motion.follow??1):preferred
    return connectArm(input,seat,elbowRoom(input,seat,pole))
  }
  const left=join(job,'left')
  const right=join(left.job,'right')
  const {job:fitted,v}=right
  return {left:{...left,v,job:fitted},right,v,job:fitted,grip}
}
/** Blend a shared set prop into a chest-relative carry. */
export function follow(a:Position,b:Position,t:number,via:V=[0,0,0]):Position{
  if(t<=0)return a
  if(t>=1)return b
  const basis:Basis=between({...a,wrist:a.center},{...b,wrist:b.center},t).basis
  return {center:add(add(a.center,sub(b.center,a.center),t),via,4*t*(1-t)),basis}
}
