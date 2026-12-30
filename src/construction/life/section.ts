/** Width of the envelope on either side of the lower limb axis.
 * A section is perpendicular to the form. The two screen edges can
 * have very different offsets when the limb rotates in depth. */
import {type V,dot,cross,sub,lerp,clamp,length,perpendicular,mul} from '../space'
import {blockLimb} from '../force/shape'
import {forceRule} from '../force/policy'
import {type ChainCues,type Recipe,safe,signs} from './cues'
export const stations=[.25,.5,.75] as const
export function plane(q:ChainCues,joint:V,eye:V){
  const v=sub(q.c,joint)
  const axis=safe(v,q.n),normal=safe(cross(eye,axis),perpendicular(axis))
  const visibility=length(cross(eye,v))/(q.arm?q.lower:7.4*.24)
  const lateral=dot(normal,q.along)
  const soft=(q.arm?dot(normal,sub(joint,q.a))>0:lateral<0)?1:-1
  return {eye,axis,normal,joint,visibility,soft} as const
}
export type Slice=ReturnType<typeof plane>
export function edgeTerms(q:ChainCues,p:Slice,side:1|-1,mode:string):number[]{
  const {arm,thick,thin,lower}=q
  const n=mul(p.normal,side)
  const taper=thick/(thick+thin)-.625,flesh=(thick+thin)/lower-.24
  const flex=1-dot(safe(sub(p.joint,q.a)),p.axis)
  const outer=dot(n,q.out),face=dot(n,q.front),toward=dot(n,q.along)
  const bend=dot(n,safe(sub(p.joint,q.a))),u=dot(n,q.normal),v=dot(n,q.across)
  const a=[1,taper,flesh]
  if(mode==='mean')return [1]
  if(mode==='taper')return a
  const b=[...a,outer,face,bend,u,v,toward,flex]
  if(mode==='turn')return b
  const l=dot(n,p.axis)
  if(Math.abs(l)>1e-4)throw Error('A section must span the limb.')
  const c=[...b,u*v,u*u,v*v,bend*bend,toward*toward,outer*outer,face*face,flex*bend]
  if(mode==='plane')return c
  const guide=arm?u:toward
  return [...c,flex*guide,flex*v,taper*u,taper*v,taper*guide,flesh*u,flesh*v,guide*guide*flesh,
    bend*guide,bend*v,bend*u,flex*u*u,flex*v*v,flex*toward*toward]
}
export function widths(q:ChainCues,p:Slice,side:1|-1,recipe:Recipe):number[]{
  const {thick:r0,thin:r1}=q
  if(recipe.mode==='force'){
    const edge=blockLimb([0,0],[1,0],r0,r1,q.arm?'forearm':'shin',p.soft,forceRule,p.visibility)
    return stations.map(t=>edge.edge(side,t)[1]*side)
  }
  const terms=edgeTerms(q,p,side,recipe.mode)
  return stations.map((t,j)=>{
    let adjustment=0
    if(recipe.coeff)for(let i=0;i<terms.length;i++)adjustment+=terms[i]!*recipe.coeff[terms.length*j+i]!
    return clamp(lerp(r0,r1,t)+adjustment*(r0+r1),.13*(r0+r1),1.14*(r0+r1))
  })
}
export function profile(q:ChainCues,p:Slice,recipe:Recipe){
  const values=signs.map(s=>[q.thick,...widths(q,p,s,recipe),q.thin])
  return (sign:number,t:number)=>{
    const row=values[sign>0?0:1]!
    const x=4*clamp(t),i=Math.min(3,Math.floor(x)),f=x-i
    const a=row[i]!,b=row[i+1]!,c=row[Math.max(0,i-1)]!,d=row[Math.min(4,i+2)]!
    return lerp(a,b,f*f*(3-2*f))+.5*f*(1-f)*((b-c)*(1-f)-(d-a)*f)
  }
}
