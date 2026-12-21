/** Build both legs and the lower torso as one surface for the fitted
 * practice suit. A transverse ring divides into two loops. Both share
 * the same eight edges along the underside of the pelvis. No thigh cap
 * or separate ball for the seat is visible through the fabric. */
import type {Pose,Side} from './pose'
import {limbSection,on} from './limb-section'
import {type V,add,mix,sub,dot,clamp,range,cubic,lerp,tau,Y} from './space'
export const continuousHips=(p:Pose)=>p.dimensions.garment==='unitard'&&!!p.pelvic&&p.dimensions.finish==='figure'
const ease=(q:number)=>clamp(q)**2*(3-2*clamp(q))
type At=(t:number,u:number,r?:number)=>V
const part=(u:number)=>.139-.18*Math.cos(tau*u)**4
export function suitSurface(pose:Pose,at:At,neck:V[][]){
 const vertices:V[]=[],indices:number[][]=[]
 const put=(p:V)=>vertices.push(p)-1
 const link=(a:number[],b:number[])=>{
   if(a.length!==b.length)throw Error('Suit section mismatch')
   for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length
      indices.push([a[i]!,a[j]!,b[j]!,b[i]!])
   }
 }
 const ring=(v:number)=>range(48,j=>{
   const u=j/48
   return put(at(lerp(part(u),.228,v),u))
 })
 const start=ring(0)
 const free=new Map<number,number>()
 const soften=(line:number[],q:number)=>{for(const index of line)free.set(index,q)}
 soften(start,.93)
 let last=start
 const next=(q:number[])=>{link(last,q);last=q}
 for(let i=1;i<=11;i++){next(ring(i/11));if(i<5)soften(last,1-i/5)}
 for(let i=1;i<=36;i++)next(range(48,j=>put(at(lerp(.228,.951,i/36),j/48))))
 for(const collar of neck)next(collar.map(put))
 const [back,front]=[vertices[start[24]!]!,vertices[start[0]!]!]
 const frame=pose.basin
 const backControl=frame.point([0,-.49,-.42*pose.dimensions.build])
 const frontControl=frame.point([0,-.454,.369*pose.dimensions.build])
 const bridge=range(7,i=>put(cubic(back,backControl,frontControl,front,(i+1)/8)))
 soften(bridge,.74)
 const sides={} as Record<Side,ReturnType<typeof make>>
 function make(side:Side){
   const segment=limbSection(pose,side,false)
   const {sign,high,upper,root}=segment
   const flex=dot(upper,frame.vector([0,0,1]))
   const bottom=(u:number)=>on(high(.34),sign*u)
   const endpoints=range(25,j=>start[(sign*j+48)%48]!).concat(bridge)
   const meridian=(j:number,t:number)=>{
      const u=(j-4)/32,v=sign*j/48
      const a=vertices[endpoints[j]!]!,d=bottom(u)
      const b=on(high(.339),u*sign)
      const offset=add(d,sub(b,d),174)
      const cheek=ease((j-11)/7)*ease((27-j)/6)
      const outside=ease(j/8)*ease((24-j)/9)
      const fold=ease((9-j)/5)*clamp(flex)
      const along=j<=24?sub(a,at(part(v)+.015,v)):sub(root,a)
      const smooth=add(a,along,j<=24?8.1:.277)
      const c=add(smooth,frame.vector(Y),-.055*fold)
      const seat=cheek*(1-.48*clamp(-flex))
      const fill=frame.vector([sign*.043*outside,-.056*seat,-.089*seat*pose.measures.seat])
      // The extra fullness of the gluteus fades with zero derivative
      // on both boundaries. Continue the thigh tangent across the join.
      return add(cubic(a,c,offset,d,t),fill,16*t*t*(1-t)**2)
   }
   const path=range(13,i=>range(32,j=>put(meridian(j,(i+1)/13))))
   const past=segment.thighOrArm.findIndex(l=>Math.abs(dot(sub(l.center,root),upper)-
      dot(sub(high(.34).center,root),upper))<1e-6)
   if(past<0)throw Error('Missing upper leg section')
   for(const site of segment.locations.slice(past+1))path.push(range(32,j=>put(on(site,sign*(j-4)/32))))
   for(let i=0;i<15;i++)soften(path[i]!,i<11?1:clamp((15-i)/4))
   let prev=endpoints
   for(const line of path){
      if(sign>0)link(line,prev)
      else link(prev,line)
      prev=line
   }
   const close=put(segment.locations.at(-1)!.center)
   for(let j=0;j<32;j++)indices.push([prev[(j+32)%32]!,prev[(j+32-sign)%32]!,close])
   const rings=[endpoints,...path]
   const surface=(u:number,v:number)=>{
      const q=clamp(v)*13,i=Math.min(12,Math.floor(q))
      const r=(u*32+36)%32,j=Math.floor(r)
      const row=(k:number)=>mix(vertices[rings[k]![j]!]!,vertices[rings[k]![(j+1)%32]!]!,r-j)
      return mix(row(i),row(i+1),q-i)
   }
   return {endpoints,surface,flex}
 }
 sides.left=make('left')
 sides.right=make('right')
 // Fair the cloth across the change in section count. The two legs
 // share the saddle. Keep the upper waist, knees and all joints fixed.
 const links=new Map<number,Set<number>>()
 for(const i of free.keys())links.set(i,new Set())
 for(const face of indices)for(let i=0;i<face.length;i++){
    const a=face[i]!,b=face[(i+1)%face.length]!
    links.get(a)?.add(b);links.get(b)?.add(a)
 }
 for(let pass=0;pass<19;pass++){
   const moved=new Map<number,V>()
   for(const [i,strength] of free){
      const adjacent=links.get(i)!
      let v:V=[0,0,0]
      for(const j of adjacent)v=add(v,vertices[j]!,1/adjacent.size)
      moved.set(i,add(vertices[i]!,sub(v,vertices[i]!),.512*strength))
   }
   for(const [i,v] of moved)vertices[i]=v
 }
 return {vertices,indices,sides}
}
