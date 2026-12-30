/** Film guides from the same skull, lids and jaw used by the drawing studies.
 * Yaw right, pitch down. Film coordinates are x right, y down. Roll,
 * parent rotation and translation belong to the actor rack in the film. */
import {faceStyle, headSurface} from '../../construction/head'
import {orbitModel, browPath} from '../../construction/orbital'
import {noseModel} from '../../construction/nasal'
import {oralModel} from '../../construction/oral'
import {type P, type V, dot, rad, add, mul, norm, cross, Y, tau} from '../../construction/space'
import type {z} from 'zod'

export type FacePose = z.input<typeof faceStyle>
export interface View {center:P, height:number, yaw:number,pitch:number,distance?:number}
export function portraitRig(pose:FacePose, view: View){
 const {center:[x,y],height,yaw,pitch,distance=6}=view
 if (![x,y,height,yaw,pitch,distance].every(Number.isFinite)||height<=0||distance<=1)
   throw Error('Check the head camera and size')
 const style=faceStyle.parse({...pose,planes:pose.planes??{},eyeModel:'sphere'})
 const skull=headSurface(style), form=skull.planes!,ball=skull.globes!
 const u=yaw*rad,v=pitch*rad
 const right:V=[Math.cos(u),0,Math.sin(u)]
 const front:V=[-Math.sin(u)*Math.cos(v),Math.sin(v),Math.cos(u)*Math.cos(v)]
 const up=cross(front,right)
 function project(q:V):P{
    const size=height/(1-dot(q,front)/distance)
    return [x+dot(q,right)*size,y-dot(q,up)*size]
 }
 const nose=noseModel(form,style)
 const tip=nose.bridge(nose.tip,0)
 const oral=oralModel(form,style)
 const eyes=([-1,1] as const).map(sign=>{
    const orbit=orbitModel(style,ball,sign)
    const brow=browPath(skull,style,orbit,sign)
    const globe=(target?:V)=>{
      const {direction,error}=orbit.sight(target)
      const a=norm(cross(Y,direction)),b=cross(direction,a)
      // The iris is a spherical cap. A circle on the cap is foreshortened
      // by the view. Never narrow the globe itself for a profile.
      function circle(radius:number,t:number):V{
        if(!(radius>=0&&radius<=orbit.r)) throw Error('Circle outside the eye')
        const c=add(orbit.c,mul(direction,Math.sqrt(orbit.r**2-radius**2)))
        return add(c,add(mul(a,Math.cos(t*tau)*radius),mul(b,Math.sin(t*tau)*radius)))
      }
      return {direction,error,circle,point:circle(0,0)}
    }
    return {orbit,brow,globe,sign}
 })
 return {skull,style,form,eyes,ball,nose,oral,tip,project,right,up,front}
}
export type PortraitRig=ReturnType<typeof portraitRig>

/** Project the nose between the sockets. Find the furthest visible
 * meridian on each horizontal section. A lid that runs behind this
 * boundary ends at the bridge, even if its corner faces the camera. */
export function nasalSilhouette(rig:PortraitRig, projection=0, brow?:P) {
 const {nose,project,right}=rig
 if(!Number.isFinite(projection)||Math.abs(projection)>.05)
    throw Error('Bridge depth must be in head units')
 const side=right[2]<0?-1:1
 const heights=[.069,.05,.033,.014,-.008,-.028,-.047,-.067,-.086,-.106,-.122,-.139,-.151,nose.tip].filter((v,i,a)=>i===a.length-1||v>nose.tip)
 const cut=heights.map(y=>{
   const away=Math.min(1,Math.max(0,(y-nose.tip)/.115))
   const root=Math.min(1,Math.max(0,(.085-y)/.066))
   const maxWidth=.44-.17*Math.max(0,(y-.03)/.04)
   const lift=projection*away*away*(3-2*away)*root*root*(3-2*root)
   const sample=(x:number)=>{
     const v=nose.bridge(y,side*x)
     return project([v[0],v[1],v[2]+lift*(1-x*x*1.22)])
   }
   let a=0,b=maxWidth
   for(let k=0;k<11;k++){
      const u=(2*a+b)/3,v=(a+2*b)/3
      if(side*sample(u)[0]<side*sample(v)[0])a=u
      else b=v
   }
   return sample((a+b)/2)
 })
 // A section sampled at the brow also contains the brow bone. Continue
 // the dorsum up to its brow attachment with one tangent instead of
 // outlining that second mass as a lump at the root of the nose.
 const end=cut[5]!,next=cut[6]!
 const delta=brow ? end[1]-brow[1] : 0
 const slope=brow&&delta>0?side*Math.min(Math.max(0,side*(next[0]-end[0])/(next[1]-end[1])),Math.max(0,side*(end[0]-brow[0])/delta)):0
 const upper=(y:number):P=>{
    if(!brow||delta<=0)return [end[0],y]
    const v=Math.max(0,Math.min(1,(end[1]-y)/delta))
    return [end[0]-(slope*delta*v*(1-v)+(end[0]-brow[0])*v*v),y]
 }
 if(brow&&delta>0)for(let i=0;i<5;i++)cut[i]=upper(cut[i]![1])
 // Interpolate within each projected section. Do not extrapolate
 // forward-facing noses to a profile. Leave the eye intact at zero yaw.
 const edge=(y:number)=>{
   if(brow&&delta>0&&y<=end[1])return upper(y)[0]
   const j=cut.findIndex(v=>v[1]>=y)
   if(j<1)return (j===0?cut[0]!:cut.at(-1)!)[0]
   const [x0,y0]=cut[j-1]!,[x1,y1]=cut[j]!
   return x0+(x1-x0)*(y-y0)/(y1-y0)
 }
 const inside=([x,y]:P)=>side*(x-edge(y))>=0
 function margin(fn:(t:number)=>P){
   if(inside(fn(0)))return 0
   let prev=0
   for(let i=1;i<=16;i++){
     let t=i/16
     if(!inside(fn(t))){prev=t;continue}
     for(let k=0;k<15;k++){
        const mid=(prev+t)/2
        if(inside(fn(mid)))t=mid
        else prev=mid
     }
     return t
   }
   return 1
 }
 return {side,edge,cut,inside,margin,upper,slope}
}

/** Trim the ink in camera space. The bridge remains an occluder above
 * this level. The input is the upper lid, excluding lash tips and brows.
 * The returned y is local, ready for a drawing rotated around its pivot. */
export function lidStop(edge:(y:number)=>number,upper:readonly P[],roll=0){
 if(!upper.length||!upper.every(p=>p.every(Number.isFinite))||!Number.isFinite(roll)||Math.abs(roll)>=80)
   throw Error('An upright upper lid and finite head roll are required')
 const t=Math.tan(roll*rad)
 const level=Math.min(...upper.map(([x,y])=>y+x*t))
 const start=Math.min(...upper.map(p=>p[1]))
 if(!roll)return start
 const distance=(y:number)=>y+edge(y)*t-level
 const y0=distance(start)
 let radius=Math.max(1,Math.abs(y0)*2)
 for(let i=0;i<12&&(distance(start-radius)>0||distance(start+radius)<0);i++)radius*=2
 let lo=start-radius,hi=start+radius
 if(!(distance(lo)<=0&&distance(hi)>=0))throw Error('No visible bridge at lid height')
 for(let i=0;i<42;i++){
   const mid=(lo+hi)/2
   if(distance(mid)<0)lo=mid
   else hi=mid
 }
 return (lo+hi)/2
}
