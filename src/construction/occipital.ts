/** Side construction of the cranial ball. The lower rear quadrant
 * runs from the back tangent to the low point. A short return meets
 * the rear of the mandible below the ear. Radius is independent of
 * ear height, lobe, flare, expression and the viewing direction. */
import {type V,clamp,lerp,tau} from './space'
import type {jawSections} from './mandible'
type Bone=ReturnType<typeof jawSections>
export function cranialArc(radius:number,back:number,b:Bone,crown:number,upperGuide:number) {
 const cy=.5-radius,cz=back+radius
 const low=cy-radius
 const center:V=[0,cy,cz]
 const circle=(t:number,x=0):V=>{
    const a=t*tau/4
    return [x,cy-radius*Math.sin(a),cz-radius*Math.cos(a)]
 }
 const bottom=circle(1),pole=circle(0)
 // Intersect a round underside with the actual ramus. Only the end
 // of the visible arc changes when the jaw moves.
 const rise=(z:number)=>cy-Math.sqrt(Math.max(0,radius**2-(z-cz)**2))
 const meet=(inset:number)=>{
    let a=low,h=Math.min(-.161,low+.13)
    for(let i=0;i<34;i++){
      const y=(a+h)/2
      if(y<rise(b.rail(y)+inset))a=y
      else h=y
    }
    const y=(a+h)/2
    return 1+2/Math.PI*Math.asin(clamp((b.rail(y)+inset-cz)/radius,0,.96))
 }
 const limit=meet(0),end=meet(.014)
 const join=circle(limit),interior=circle(end)
 const onBack=(y:number)=>cz-Math.sqrt(Math.max(0,radius**2-(cy-y)**2))
 const across=(h:number)=>clamp((h-cy)/radius)
 const ellipse=(u:number)=>crown+(back-crown)*Math.sqrt(1-u*u)
 // Leave the circle on its vertical tangent. Ease toward the upper
 // occipital station and arrive at the crown on a horizontal tangent.
 const pull=clamp((upperGuide-ellipse(across(.30)))*.48,-.016,.016)
 const upper=(h:number)=>{
   const t=across(h)
   return ellipse(t)+pull*Math.sin(Math.PI*t)**2
 }
 // The ring parameter increases along the surface. Near the underside
 // it ceases to be a height. This permits a return behind the jaw instead
 // of a horizontal ledge or a collapsed edge at the bottom of the ear.
 const base=-.203,neck=-.245
 const root=Math.min(-.322,interior[1]-.038)
 const at=(u:number):V=>{
    if(u>=cy)return [0,u,upper(u)]
    if(u>=base){
       const t=(cy-u)/(cy-base)
       const initial=(cy-base)/(Math.PI*.5*radius)
       return circle(t*lerp(initial,1,t))
    }
    if(u>=neck)return circle(lerp(1,end,(base-u)/(base-neck)))
    const t=clamp((u-root)/(neck-root))
    const h=u<root?u:lerp(root,interior[1],t)
    return [0,h,b.rail(h)+Math.min(.014,(h-b.floor)*.14)]
 }
 const behind=(h:number)=>h>cy?Math.min(upper(h),b.rail(h)):h<low-1e-10?b.rail(h):Math.min(onBack(h),b.rail(h))
 return {center,radius,low,limit,circle,join,pole,bottom,at,behind,base,neck,root}
}
