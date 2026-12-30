/** A boot has two floor pivots and a rigid sole. While it is in
 * contact, a turn can only occur about the bearing edge. In flight the
 * ankle follows an arc. Bone length limits the pelvis, never the shoe. */
import {type V,add,sub,mix,rotate,turn,lerp,dist,Y,Z,X} from '../space'
import {type LifeInput} from '../life/model'
import type {LifeSide} from '../life/cues'
import {apply,spin} from '../handoff/geometry'
import {editLifePose} from '../life/adjust'
import {ease} from './spring'
export const sole={heel:-.235,toe:.732,ankle:.41,width:.214}
export type Print={under:V,yaw:number}
export type Step={start:Print,stop:Print,lift:number,leave:number,land:number,settle:number,
  rise:number,push:number,strike:number,sideways:number}
export type Pivot='heel'|'toe'|'flat'|'air'
export function rock(q:Print,angle:number){
  const frame=spin([q.yaw,angle,0])
  const flat=spin([q.yaw,0,0])
  const pivot=angle>0?sole.toe:sole.heel
  const contact=add(q.under,flat.z,pivot)
  const center=add(contact,frame.z,-pivot)
  return {center,frame,angle,yaw:q.yaw,contact}
}
export function footAt(plan:Step,t:number){
  const {start,stop,lift,leave,land,settle,push,strike,rise,sideways}=plan
  if(!(lift<leave&&leave<land&&land<settle&&push>=0&&strike>=0&&rise>0))throw Error('Check the takeoff and landing order')
  const off=t>leave&&t<land
  const flying=()=>{
    const k=(t-leave)/(land-leave),u=ease(k,0,1)
    const a=rock(start,push),b=rock(stop,-strike)
    const angle=lerp(push,-strike,ease(k,.03,.92))
    const yaw=lerp(start.yaw,stop.yaw,u)
    const frame=spin([yaw,angle,0])
    const crest=Math.sin(Math.PI*k)**2
    const center=add(add(mix(a.center,b.center,u),turn(X,Y,yaw),sideways*crest),Y,rise*crest)
    return {center,yaw,frame,angle,contact:undefined}
  }
  const p=off?flying():t<=leave?rock(start,push*ease(t,lift,leave)):rock(stop,-strike*(1-ease(t,land,settle)))
  return shoe(p,off)
}
/** Build the same sole from an explicit world-space pivot or flight.
 * A stride and a stationary transfer share the fitted ankle and toe. */
export function shoe(p:Omit<ReturnType<typeof rock>,'contact'>&{contact:V|undefined},off:boolean){
  const {center,frame}=p
  const at=(x:number,y:number,z:number)=>add(center,apply(frame,[x,y,z]))
  const ankle=at(0,sole.ankle,0),toe=at(0,0,sole.toe),heel=at(0,0,sole.heel)
  const ground:Pivot=off?'air':Math.abs(p.angle)<.000001?'flat':p.angle>0?'toe':'heel'
  return {...p,at,ankle,toe,heel,ground}
}
export type Foot=ReturnType<typeof footAt>
export type Legs=Record<LifeSide,Foot>
export type Stance={root:V,pelvis:V,ribs:V,neck:V,feet:Legs,spread?:number}
const sides=['left','right'] as const
/** Reserve a little knee flexion even at the top of the rise.
 * Keeping the same planted floor point also preserves stride length. */
export function fitStance(job:LifeInput,q:Stance){
  const {root,pelvis,ribs,neck,feet}=q
  let ceiling=Infinity
  const horizontal=(p:V):V=>[p[0],0,p[2]]
  for(const side of sides){
    const offset=rotate(sub(job.pose.points[side+'Hip']!,job.pose.points.base!),pelvis)
    const {ankle}=feet[side]
    const dx=dist(horizontal(add(root,offset)),horizontal(ankle))
    const [a,b]=job.pose.lengths[side==='left'?'leftLeg':'rightLeg']
    if(dx>=a+b-.006)throw Error('Step exceeds the leg length')
    ceiling=Math.min(ceiling,ankle[1]+Math.sqrt((a+b-.006)**2-dx**2)-offset[1])
  }
  const limit=ceiling-root[1]
  const fitted=add(root,Y,Math.min(0,limit))
  const pose=editLifePose(job.pose,[
    {part:'chest',turn:ribs},{part:'body',turn:pelvis,to:fitted},{part:'neck',turn:neck}
  ])
  const poles:LifeInput['poles']={...job.poles}
  for(const side of sides){
    const f=feet[side],sign=side==='left'?1:-1
    const p=pose.points
    p[side+'Ankle']=f.ankle
    const toe=(x:number)=>f.at(x,sole.ankle-.284,.595)
    p[side+'Toe']=toe(0)
    p[side+'Little']=toe(.15*sign)
    p[side+'Big']=toe(-.15*sign)
    const yaw=lerp(f.yaw,pelvis[0],.42)
    const pole=add(p[side+'Hip']!,turn(Z,Y,yaw+sign*(q.spread??3)),2)
    poles[side==='left'?'leftLeg':'rightLeg']=pole
  }
  return {job:{...job,pose,poles},root:fitted,ceiling,drop:root[1]-fitted[1],feet}
}
