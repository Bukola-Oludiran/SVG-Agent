/** Observations are deviations of each contour from the chord joining
 * its own two end marks, expressed in mean end widths. This supplements
 * a tapered graphic block-in. It does not replace anatomical sections. */
import {type P,clamp,lerp} from '../space'
export const shapeClauses={
  shin:{slim:.24,base:.36,full:.47,bold:.61},
  forearm:{slim:.1,base:.18,full:.26,bold:.35},
  share:{equal:.5,moderate:.66,clear:.8,firm:.925,single:1},
  time:{early:[.96,.86,.36],center:[.75,1,.75],release:[.93,1,.54],late:[.57,1,.88]},
  offset:{none:0,small:.12,large:.24,reverse:-.16},
} as const
export type ShapeRule={[K in keyof typeof shapeClauses]:keyof typeof shapeClauses[K]}
export const evenShape:ShapeRule={shin:'base',forearm:'base',share:'equal',time:'center',offset:'none'}
export type Segment='shin'|'forearm'
export function contourStops(part:Segment,rule:ShapeRule){
  const m=shapeClauses[part][rule[part]],f=shapeClauses.share[rule.share]
  const turn=shapeClauses.time[rule.time],delta=shapeClauses.offset[rule.offset]
  const firm=turn.map((v,i)=>m*((1-f)*v+(1-i)*delta))
  const bow=turn.map(v=>m*f*v)
  return [bow,firm] as const
}
export function contourAt(part:Segment,rule:ShapeRule,t:number){
  const x=clamp(t)*4,i=Math.min(3,Math.floor(x))
  const offset=(profile:number[])=>{
    const values=[0,...profile,0]
    const a=values[i]!,b=values[i+1]!,prev=values[Math.max(0,i-1)]!,next=values[Math.min(4,i+2)]!,u=x-i
    return lerp(a,b,u*u*(3-2*u))+.5*u*(1-u)*((b-prev)*(1-u)-(next-a)*u)
  }
  return contourStops(part,rule).map(offset) as P
}
/** Build two open edges of a projected limb. Supply the actual joint
 * radii and choose the softer side from the flexion plane. As the limb
 * points at the viewer, a section owns the end and the extra bow fades. */
export function blockLimb(a:P,b:P,r0:number,r1:number,part:Segment,soft:-1|1,rule:ShapeRule,visibility=1){
  const x=b[0]-a[0],y=b[1]-a[1],length=Math.hypot(x,y)
  const u=length<1e-8?0:-y/length,v=length<1e-8?1:x/length
  const edge=(sign:-1|1,t:number):P=>{
    const swell=contourAt(part,rule,t)[soft===sign?0:1]
    const r=sign*(lerp(r0,r1,t)+swell*(r0+r1)*clamp(visibility))
    return [lerp(a[0],b[0],t)+r*u,lerp(a[1],b[1],t)+r*v]
  }
  return {edge,bow:(t:number)=>edge(soft,t),firm:(t:number)=>edge(soft===1?-1:1,t)}
}
