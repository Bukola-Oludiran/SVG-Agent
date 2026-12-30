/** A separating plane for an entire interval, including head features
 * whose triangle count changes. Every straight path between the two
 * poses lies on the same side of the plane as its endpoints. */
import {type V,sub,dot,norm,clamp,mix,length} from '../space'
import type {Solid} from './solids'

type Path=[Solid,Solid]
export function clearPath(a:Path,b:Path){
  const simple=boxGap(a,b)
  if(simple>0)return simple
  let axis=sub(a[0].lo,b[0].lo)
  for(let i=0;i<36&&length(axis)>1e-9;i++){
    const next=sub(extreme(a,axis,1),extreme(b,axis,-1))
    const gap=dot(next,norm(axis))
    if(gap>1e-7)return gap
    const toward=sub(axis,next)
    const step=clamp(dot(axis,toward)/Math.max(1e-18,dot(toward,toward)))
    axis=mix(axis,next,step)
  }
  return 0
}

function boxGap(a:Path,b:Path){
  const high=(p:Path,i:number)=>Math.max(p[0].hi[i]!,p[1].hi[i]!)
  const low=(p:Path,i:number)=>Math.min(p[0].lo[i]!,p[1].lo[i]!)
  const gap=(i:number)=>Math.max(low(a,i)-high(b,i),low(b,i)-high(a,i))
  return Math.max(gap(0),gap(1),gap(2))
}

function extreme(path:Path,axis:V,sign:number){
  const a=vertex(path[0],axis,sign)
  const b=vertex(path[1],axis,sign)
  return dot(sub(a,b),axis)*sign<0?a:b
}

function vertex(part:Solid,[x,y,z]:V,sign:number):V{
  const {pos}=part.mesh()
  let lo=Infinity,chosen=0
  for(let i=0;i<pos.length;i+=3){
    const v=(pos[i]!*x+pos[i+1]!*y+pos[i+2]!*z)*sign
    if(v>=lo)continue
    lo=v
    chosen=i
  }
  if(!Number.isFinite(lo))throw Error('Check the shape of '+part.id)
  return [pos[chosen]!,pos[chosen+1]!,pos[chosen+2]!]
}
