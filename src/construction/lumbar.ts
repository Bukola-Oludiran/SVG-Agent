/** Integrate the moving up vector in head units. Blending two long lines
 * in space lets the waist drift off its own normal in a deep bend. Keep
 * each section normal to the curve and rotate both sides as one ring. */
import {type V,add,clamp,dot,mix,rotate,rad,Y,O} from './space'
export function lumbarCurve(base:V,cage:V,h:number){
  const a=rotate(Y,base),b=rotate(Y,cage)
  const delta=Math.acos(clamp(dot(a,b),-1,1))/rad
  const r=clamp((delta-10)/12)
  const weight=r*r*(3-2*r)
  if(!weight)return undefined
  const end=.588
  const progress=(t:number)=>{
    const v=clamp(t/end)
    // Ease only the ends. A long constant bend distributes compression
    // across the abdomen and the obliques, away from the belt.
    const rim=.19
    const run=(q:number)=>q<rim?q*q/(2*rim):q-rim/2
    return v<.5?run(v)/(1-rim):1-run(1-v)/(1-rim)
  }
  const orientation=(t:number)=>mix(base,cage,progress(t))
  const n=36,ds=end/n
  const points:V[]=[O],tangents=[a]
  for(let i=1;i<=n;i++){
    const next=rotate(Y,orientation(ds*i))
    points.push(add(points[i-1]!,mix(tangents[i-1]!,next),ds*h))
    tangents.push(next)
  }
  const center=(t:number)=>{
     if(t<=0)return add(O,a,t*h)
     if(t>=end)return add(points[n]!,b,(t-end)*h)
     const i=Math.min(n-1,Math.floor(t/ds)),v=t/ds-i
     return add(points[i]!,mix(tangents[i]!,tangents[i+1]!,v/2),v*ds*h)
  }
  return {weight,delta,center,orientation,shoulders:center(1)}
}
