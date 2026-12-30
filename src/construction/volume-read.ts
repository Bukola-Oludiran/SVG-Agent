/** Small articulated envelopes for comparing poses before rendering.
 * A thumb or a boot can touch another silhouette while the wrist and
 * ankle are far away. Sample projected volumes, including their depth.
 * This estimate deliberately excludes props, costumes and cast shadows.
 */
import {palmAxes} from './force/support'
import { handSkeleton } from './extremities'
import { figurePose, limbAcross, signOf, sides, type Figure, type Pose, type Side } from './pose'
import { add, clamp, cross, distance2, frame, lerp, mean, mix, mul,
 norm, rotate, sub, turn, type Camera,type V } from './space'

/** Use the same final forearm frame as the surface drawing. */
export function handFrame(s:Figure,p:Pose,side:Side){
 const {joint,tip}=p.limbs[side].arm
 const lower=norm(sub(tip,joint))
 const x=limbAcross(p,side,true),arm=side==='left'?s.leftArm:s.rightArm

 const z=norm(cross(lower,turn(x,lower,signOf(side)*arm.pronation)))
 const axis=norm(cross(lower,z))
 const point=(q:V)=>{
    if(s.bearing?.kind==='palm'&&s.bearing.side===side)return add(tip,palmAxes(s.bearing.yaw,s.handSize).vector(q))
    const [u,v,w]=mul(rotate(q,arm.wrist),s.handSize)
    return add(add(add(tip,axis,u),lower,v),z,w)
 }
 return {point,arm}
}
type Ball={x:number;y:number;r:number;z:number;radius:number;group:number}
const dirs=Array.from({length:10},(_,i)=>[Math.cos(i*Math.PI/5),Math.sin(i*Math.PI/5)] as const)
export function readVolumes(s:Figure,cam:Camera){
 const p=figurePose(s),model=frame(s.at,s.rotate,s.scale)
 const unit=distance2(cam.plot(model.at),cam.plot(add(model.at,cam.right,model.scale)))||1
 const balls:Ball[]=[]
 const ball=(group:number,where:V,radius:number)=>{
    const c=model.point(where),[u,v]=cam.plot(c)
    const r=distance2([u,v],cam.plot(add(c,cam.right,radius*model.scale)))/unit
    balls.push({x:u/unit,y:v/unit,z:cam.depth(c)/model.scale,r,radius,group})
 }
 const line=(group:number,a:V,b:V,r:number,t:number,n=6)=>{
    for(let i=0;i<=n;i++)ball(group,mix(a,b,i/n),lerp(r,t,i/n))
 }
 const b=s.build*(.65+.35*s.heads/7.5)
 const j=p.joints
 // Skull, jaw, sternum, shoulder girdle, waistband and hip block.
 ball(8,p.head.at,.428);ball(8,p.head.point([0,-.245,.11]),.287)
 line(9,j.neck!,j.skull!,.18,.21,3)
 line(9,j.leftShoulder!,j.rightShoulder!,.222*b,.222*b)
 line(9,j.pelvis!,j.ribcage!,.385*b,.48*b)
 line(9,j.leftHip!,j.rightHip!,.319*b,.319*b)
 const u=s.shoulders*.21
 line(9,p.chest.point([-u,0,0]),p.chest.point([u,0,0]),.395*b,.395*b)
 for(const [i,side] of sides.entries()){
    const {arm,leg}=p.limbs[side]
    line(4+i,arm.root,arm.joint,.233*b,.159*b)
    line(4+i,arm.joint,arm.tip,.183*b,.103*b)
    line(6+i,leg.root,leg.joint,.35*b,.203*b)
    line(6+i,leg.joint,leg.tip,.228*b,.119*b)
    const hand=handFrame(s,p,side)
    line(i,hand.point([0,.11,0]),hand.point([0,.425,0]),s.handSize*.142,s.handSize*.192,3)
    const h=hand.arm.hand
    // Finger-pin targets require the whole mounted scene. Use a conservative
    // closed volume for that case and for a cylindrical hold.
    if(h.grasp||h.touch)ball(i,hand.point([0,.514,.098]),s.handSize*.245)
    else {
      const {fingers,thumb}=handSkeleton({...h,color:h.color??s.color,side},undefined,true)
      for(const finger of [...fingers,thumb]){
        for(const q of finger.joints.slice(1))ball(i,hand.point(q),s.handSize*.061)
      }
    }
    const heel=j[side+'Heel']!,toe=j[side+'Foot']!
    line(i+2,mix(heel,leg.tip,.53),mix(toe,mean([j[side+'Ball']!,j[side+'Outer']!]),.45),.158*s.footSize,.141*s.footSize)
 }
 const seen=new Array(9).fill(0) as number[],opening=seen.slice(),total=seen.slice()
 for(const a of balls){
    const k=a.group
    if(k>8)continue
    // Only a local neighbourhood can occlude samples on this cross section.
    const around=balls.filter(c=>c.group!==k&&Math.abs(a.x-c.x)<a.r+c.r+.14&&Math.abs(a.y-c.y)<a.r+c.r+.14)
    if(!around.length){total[k]=total[k]!+10;seen[k]=seen[k]!+10;opening[k]=opening[k]!+10;continue}
    for(const [dx,dy] of dirs){
       let hidden=false,margin=.14
       const x=a.x+dx*a.r*.67,y=a.y+dy*a.r*.67
       for(const c of around){
          const u=c.x-x,v=c.y-y,t=u*u+v*v
          const d=Math.sqrt(t)
          margin=Math.min(margin,d-c.r)
          if(d<=c.r&&c.z-c.radius*Math.sqrt(Math.max(0,1-t/(c.r*c.r||1)))<a.z-.74*a.radius){
            hidden=true;break
          }
       }
       total[k]=total[k]!+1
       if(!hidden){seen[k]=seen[k]!+1;opening[k]=opening[k]!+clamp((margin+.045)/.169)}
    }
 }
 const visible=seen.map((v,i)=>v/total[i]!)
 const free=opening.map((v,i)=>v/total[i]!)
 return {visible,free}
}
