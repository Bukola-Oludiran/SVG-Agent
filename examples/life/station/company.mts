/** Positions in head heights. Actors, contacts and cloth are solved
 * before framing. The camera never feeds back into an action. */
import {type V,add,sub,mul,mix,clamp,dot,norm} from '../../../src/construction/space.ts'
import {placement,type Placement} from '../../../src/construction/travel/course.ts'
import {stage,type LifeInput} from '../../../src/construction/life/model.ts'
import {type PlayerId,type Build,captain} from '../../../src/construction/life/company.ts'
import {type Arc} from '../../../src/construction/travel/runner.ts'
import {walking,type Walk} from '../../../src/construction/performance/feet.ts'
import {stand} from '../../../src/construction/response/stage.ts'
import {openArms} from '../../../src/construction/response/support.ts'
import {type Beat,type FaceKey,reaction} from '../../../src/construction/response/acting.ts'
import {connectArm} from '../../../src/construction/handoff/reach.ts'
import {type WorkingPose} from '../../../src/construction/winding/reach.ts'
import {cue,type Marks} from '../../../src/construction/winding/timing.ts'
import {gesture,type MovingHand} from '../../../src/construction/performance/actions.ts'
import {shot} from '../poses.mts'
import {ease,pulse} from '../return/blocking.mts'

export {stage,placement,cue,ease,pulse,add,sub,mul,mix,dot,norm,clamp,captain}
export type {V,Placement,Beat,FaceKey,WorkingPose,PlayerId,Marks,Arc,Walk,LifeInput,MovingHand}
export type Cue=(...m:Marks)=>number
export const at=(t:number):Cue=>(...keys)=>cue(t,...keys)
export const blink=(t:number,...beats:number[])=>Math.max(0,...beats.map(k=>pulse(t,k,2.197,3.283)))
export const arc=(swing:number,bend:number,out:number,inward:number,twist:number,curl:number):Arc=>({swing,bend,out,inward,twist,curl})
export type Key=[number,number,number,number,number,number,number]
export function motion(t:number,keys:Key[]):Arc{
  const get=(i:number)=>cue(t,...keys.map(k=>[k[0],k[i]!] as [number,number]))
  return arc(get(1),get(2),get(3),get(4),get(5),get(6))
}
export type Staging={who:PlayerId,build?:Build,t:number,place:Placement,walk:Walk,height:number,
  pelvis:V,ribs:V,head:V,drop?:number,phase:number,flutter:number,air?:number}
export function block(v:Staging){
  const {who,place,t,walk,pelvis,ribs,height,head,flutter,phase,drop,air=0}=v
  const marks=walking(walk,t,place)
  const job=shot(who,22,0,{azimuth:0,elevation:0,pass:'color',quality:'detailed',stroke:who==='ama'?.87:.886,scarf:'none',seat:'none',prop:'none'},v.build)
  const stance=stand(job,{root:[0,height,0],pelvis,ribs,feet:marks.feet,spread:who==='ama'?6:5},head)
  const eye=place.world(add(stance.job.pose.points.head!,[0,.073,.2]))
  const dress={feet:marks.feet,flutter,stream:{time:t,phase,air,drop}}
  return {who,place,marks,stance,eye,dress,head,prints:[marks.left.print,marks.right.print]}
}
export type Body=ReturnType<typeof block>
export type Swing=ReturnType<typeof gesture>|{spec:MovingHand['spec'],pole:V}
export function loose(person:Body,left:Arc|Swing,right:Arc|Swing){
  const {who,stance:{job}}=person
  const l='spec' in left?left:gesture(job,'left',left)
  const r='spec' in right?right:gesture(job,'right',right)
  const grip=openArms(who,r.spec,l.spec)
  const a=connectArm(job,grip.left,l.pole),b=connectArm(a.job,grip.right,r.pole)
  return {grip,v:b.v,job:b.job,left:{...a,v:b.v,job:b.job},right:b}
}
export function cast(p:Body,actor:WorkingPose,face:Beat){
  return {...p,actor,face,portrait:reaction(actor.v,face)}
}
export type Player=ReturnType<typeof cast>
