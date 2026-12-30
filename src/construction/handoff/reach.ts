/** Join the existing Life pose to a working hand. Preserve the actor's
 * upper and lower arm lengths. The pole blends wrist alignment with
 * the relaxed hang of the elbow. Solve from rest for every exposure. */
import {type V,add,sub,norm,dot,dist,clamp,rad,perpendicular,turn,Y,mul} from '../space'
import {type LifeInput,stage} from '../life/model'
import {editLifePose} from '../life/adjust'
import {type ArmSeat} from './load'
import {reachChain} from '../pose'
import type {Basis} from '../life/model'

/** All legal elbow solutions lie on a circle. Trade bend away from
 * the thumb axis for a small amount of flexion, letting the whole
 * shoulder advance first. A soft preference keeps the elbow down. */
export function poleFor(sk:V,wrist:V,frame:Basis,lengths:[number,number],sign:number){
  const q=reachChain(sk,wrist,add(sk,Y,-1),...lengths)
  const n=norm(sub(wrist,sk)),x=perpendicular(n,mul(Y,-1))
  const u=dot(sub(q.joint,sk),x)
  const center=add(q.joint,x,-u)
  function row(t:number){
    const b=add(center,turn(x,n,t),u)
    const f=norm(sub(wrist,b)),travel=dot(f,frame.y)
    const across=dot(f,frame.x),up=dot(f,frame.z)
    const avoid=Math.max(0,(sign===1?1.055:.68)-b[2])
    const tilt=Math.max(0,sign*b[0]-2.12)
    const loss=across*across*5+up*up*.91+(1-travel)*1.5+avoid*avoid*11+tilt*tilt*2+
      Math.max(0,b[1]-sk[1]+.32)**2*7+Math.max(0,.72-travel)**2*4+(t/96)**2*.91
    return {b,loss,t}
  }
  let best=row(0)
  for(let t=-81;t<=81;t+=9){
    const v=row(t)
    if(v.loss<best.loss)best=v
  }
  for(const dt of [4.5,2.25,1,.5,.25,.125,.0625,.03125,.015625,.0078125]){
    const a=row(best.t-dt),b=row(best.t+dt)
    if(a.loss<best.loss)best=a
    if(b.loss<best.loss)best=b
  }
  return best
}

export function connectArm(input:LifeInput,seat:ArmSeat,pole?:V){
  const {actor,wrist,joints,frame}=seat
  if(input.actor!==actor)throw Error('Match the hand and figure.')
  const side=seat.hand.spec.side
  const link=side==='left'?'leftArm':'rightArm'
  const pose=editLifePose(input.pose,[{part:side==='left'?'leftHand':'rightHand',to:wrist,shoulder:'follow'}])
  const p=pose.points
  for(const [i,{points}] of joints.entries()){
    p[side+['Thumb','Index','Middle','Ring','Pinky'][i]]=points[0]!
    for(let k=1;k<=3;k++)p[side+'F'+(i+1)+k]=points[k]!
  }
  const sk=p[side+'Shoulder']!,lower=pose.lengths[link][1]
  const target=pole??poleFor(sk,wrist,frame,pose.lengths[link],actor==='oru'?-1:1).b
  const job={...input,pose,poles:{...input.poles,[link]:target}}
  const v=stage(job),chain=v.limb(side,'Arm')
  const {a,b,c,upper}=chain
  const fore=norm(sub(c,b))
  const upperError=Math.abs(dist(a,b)-upper)
  const lowerError=Math.abs(dist(c,b)-lower)
  const bend=Math.acos(clamp(dot(fore,frame.y),-1,1))/rad
  const signed=Math.atan2(dot(fore,frame.x),dot(fore,frame.y))/rad
  const fold=Math.atan2(dot(fore,frame.z),dot(fore,frame.y))/rad
  const error=Math.max(upperError,lowerError,chain.chain.residual)
  return {v,job,seat,chain,side,report:{actor,side,shoulder:a,elbow:b,wrist:c,upper,lower,error,
    elbowBend:chain.chain.bend,wristAngle:bend,across:signed,extension:fold}}
}
export type Reach=ReturnType<typeof connectArm>
