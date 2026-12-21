/** The edge of the jaw is a tangent to a surface. In a three-quarter
 * view the eye sees the near side and the far corner retreats behind
 * the cheek. Work in local head space until the final projection. */
import type {designSurface} from './profile-form'
import {type P,type V,sample,lerp,clamp} from './space'
type Form=ReturnType<typeof designSurface>
export function jawBorder(f:Form,sign:number,h:number,t:number):V{
 const b=f.bone.radius(h)*clamp(t)
 const x=sign*f.width(h)*Math.sqrt(1-b*b)
 // Only the strip between the side plane and the posterior tangent is
 // part of the jaw. The return to the throat belongs to the neck.
 return [x,h,f.bone.back(h,b,0,f.bone.side(h))]
}
export function jawOutline(f:Form,plot:(q:V)=>P,sign:number,steps=60){
 const start=clamp(f.ear(sign)[1]-.134,-.248,-.176)
 const tangent=(h:number)=>{
   let lo=0,hi=1
   const point=(t:number)=>jawBorder(f,sign,h,t)
   const x=(t:number)=>sign*plot(point(t))[0]
   for(let i=0;i<17;i++){
     const a=lerp(lo,hi,1/3),b=lerp(lo,hi,2/3)
     if(x(a)>x(b))hi=b
     else lo=a
   }
   return [point(0),point((lo+hi)/2),point(1)].reduce((a,b)=>sign*plot(a)[0]>sign*plot(b)[0]?a:b)
 }
 const edge=sample(steps,u=>tangent(lerp(start,f.floor,Math.sin(Math.PI*.5*u))))
 return [...edge,f.motor.seat]
}
