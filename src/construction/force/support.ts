/** A drawing test for a still figure on horizontal surfaces.
 * A point can touch a prop without carrying any of the figure's weight.
 * No inference about grip, friction, acceleration or muscle forces. */
import {z} from 'zod'
import {type V,type P,add,sub,dist,frame,det,vec,num,clamp} from '../space'
import type {Pose,Figure,Side} from '../pose'

export const bearingSchema=z.discriminatedUnion('kind',[
  z.object({
    kind:z.literal('palm'), side:z.enum(['left','right']),
    use:z.enum(['touch','support','drive']), at:vec, yaw:num.default(0),
  }).strict(),
  z.object({kind:z.literal('seat'),use:z.literal('support'),at:vec}).strict(),
])
export type Bearing=z.output<typeof bearingSchema>
export const palmAxes=(yaw:number,scale:number)=>frame([0,0,0],[yaw,90,0],scale)
// Address on the heel of the hand. The local +z side faces the bench.
export const palmOffset=(yaw:number,scale:number)=>palmAxes(yaw,scale).vector([0,.188,.085])
export const seatOffset=(s:Pick<Figure,'build'>):V=>[0,-.403*s.build,-.167*s.build]
export const plane=([x,,z]:V):P=>[x,z]
export function supportMargin(hull:P[],p:P){
  if(hull.length<3)return null
  return Math.min(...hull.map((a,i)=>{
    const b=hull[(i+1)%hull.length]!
    return det(a,b,p)/(Math.hypot(a[0]-b[0],a[1]-b[1])||1)
  }))
}
export function contact(pose:Pose,world:(q:V)=>V,unit:number){
  const s=pose.dimensions,b=s.bearing
  if(!b)return
  const palm=b.kind==='palm',side:Side|undefined=palm?b.side:undefined
  const point=palm?add(pose.limbs[b.side].arm.tip,palmOffset(b.yaw,s.handSize)):seatOffset(s)
  const gap=dist(world(point),world(b.at))
  const up=sub(world([0,1,0]),world([0,0,0]))
  const level=up[1]>.99999*unit
  const aligned=level&&gap<=.001*unit
  const counts=b.use!=='touch'&&aligned
  // Represent pressure over the palm or two sit bones. A high contact
  // projects vertically onto the ground. It is not a foot on the floor.
  const pads:V[]=palm?[point]:[-1,1].map(k=>add(point,[1,0,0],k*s.hips*.16))
  return {kind:b.kind,use:b.use,side,at:world(b.at),gap,aligned,counts,
    footprint:counts?pads.map(q=>plane(world(q))):[]}
}

/** Extremes of the fraction carried by the prop. Vertical point reactions
 * are nonnegative, sum to 1 and have a given centroid. A vertex of that
 * feasible set uses at most 3 pads. Degenerate triangles are skipped. */
export function loadRange(feet:P[],prop:P[],p:P):[number,number]|null{
  const pads=[...feet,...prop]
  let lo=Infinity,hi=-Infinity
  for(let a=0;a<pads.length-2;a++)for(let b=a+1;b<pads.length-1;b++)for(let c=b+1;c<pads.length;c++){
    const A=pads[a]!,B=pads[b]!,C=pads[c]!,d=det(A,B,C)
    if(Math.abs(d)<1e-15)continue
    const u=det(p,B,C)/d,v=det(A,p,C)/d,w=1-u-v
    if(Math.min(u,v,w)<-1e-7)continue
    const share=(a>=feet.length?u:0)+(b>=feet.length?v:0)+(c>=feet.length?w:0)
    lo=Math.min(lo,share)
    hi=Math.max(hi,share)
  }
  return lo<=hi?[clamp(lo),clamp(hi)]:null
}
