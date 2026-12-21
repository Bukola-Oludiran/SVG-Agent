import {anklePoint} from './extremity-guides'
import {type V,add,mul,mix,norm,turn,cross,lerp,sample,rotate,cubic} from './space'
import {type LimbSection,on} from './limb-section'
import type {Pose,Side} from './pose'

/** Carry the anatomical side of the elbow with the upper arm and
 * the anatomical side of the wrist with the palm. The ulna sets the
 * pivot. The radius rolls over it and grows wider toward the thumb. */
export function armBones(q:LimbSection){
   const {x,sign,joint,lower,tip,fore,corner,low,high,root}=q
   const across=mul(x,sign),back=mul(norm(cross(lower,x)),-1)
   const radius=corner.width
   const medial=add(joint,across,-1.02*radius),lateral=add(joint,across,.957*radius)
   const olecranon=q.capPoint(0,.019*sign)
   const u0=add(joint,across,-.478*radius)
   const uTip=add(tip,across,-.098*low(1).width)
   const ulnar=(t:number)=>add(mix(u0,uTip,t),back,.251*radius*(1-t)**2)
   const twist=(t:number)=>turn(across,lower,sign*fore.pronation*t)
   const radial=(t:number)=>{
      const gap=lerp(radius*.968,.822*low(1).width,t)
      const shaft=add(mix(u0,uTip,t),twist(t),gap)
      return add(shaft,back,-.1*radius*Math.sin(Math.PI*t))
   }
   const radialStart=radial(0),radialEnd=radial(1)
   const front=norm(cross(q.upper,x))
   const elbowAxis=[medial,lateral]
   const humerus=[root,add(mix(root,joint,.53),front,.044*q.scale),joint]
   const elbow=[medial,olecranon,lateral]
   const winding=(t:number)=>on(low(t),sign*.25)
   const ridge=sample(32,t=>on(low(t),sign*(.184+.113*t)))
   const extensor=sample(32,t=>on(low(t),sign*lerp(.372,.501,t)))
   const flexor=sample(32,t=>on(low(t),-sign*lerp(.178,.092,t)))
   const biceps=sample(22,t=>on(high(.231+.698*t),sign*lerp(-.049,.026,t)))
   const triceps=sample(22,t=>on(high(.179+.806*t),sign*lerp(.473,.528,t)))
   return {medial,lateral,olecranon,elbowAxis,elbow,humerus,ulnar,radial,
    uTip,radialStart,radialEnd,across,twist,winding,ridge,flexor,extensor,biceps,triceps}
}
export type ArmBones=ReturnType<typeof armBones>

/** The thigh steps out to the trochanter, then comes back to the knee.
 * Keep the knee shield on the front of the hinge. Set the fibula on
 * the outside, ending below the inside ankle. */
export function legBones(p:Pose,side:Side,q:LimbSection){
   const {joint,root,x,sign,lower,corner,high,low}=q
   const across=mul(x,sign)
   const outer=p.joints[side+'Trochanter']!
   const inward=add(joint,across,-.718*corner.width)
   const outward=add(joint,across,.712*corner.width)
   const femur=[root,outer,add(mix(outer,joint,.393),across,.022*q.scale),joint]
   const shield=p.cervical?q.capPoint(0,0):on(corner,0,.94)
   const shieldBody:V[]=[[-.47,-.43],[0,-.61],[.47,-.415],[.434,.178],[0,.633],[-.454,.145]]
      .map(([a,b])=>q.capPoint(.293*b!,.174*a!*sign))
   const front=norm(cross(lower,x))
   const step=side==='left'?p.dimensions.leftLeg:p.dimensions.rightLeg
   const ankle=(medial:boolean)=>{
     const off=anklePoint(sign,medial)
     return add(q.tip,rotate(off,step.foot),p.dimensions.footSize)
   }
   const innerAnkle=ankle(true),outerAnkle=ankle(false)
   const tibial=add(low(.122).center,front,.676*low(.122).depth)
   const tibia=(t:number)=>cubic(joint,tibial,mix(joint,innerAnkle,.71),innerAnkle,t)
   const fibula=(t:number)=>mix(add(low(.112).center,across,low(.112).width*.718),outerAnkle,t)
   const crest=sample(28,t=>on(low(.112+.788*t),-sign*lerp(.026,.068,t)))
   const sling=sample(24,t=>on(high(.081+.883*t),sign*lerp(.098,-.21,t)))
   const calf=sample(25,t=>on(low(.078+.773*t),sign*lerp(.432,.501,t)))
   return {outer,femur,inward,outward,shield,shieldBody,innerAnkle,outerAnkle,tibial,tibia,fibula,crest,sling,calf}
}
export type LegBones=ReturnType<typeof legBones>
