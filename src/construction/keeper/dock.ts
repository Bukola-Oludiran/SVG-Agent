/** Lock a moving tool to a seat on another articulated object. Supply
 * one orthonormal basis in each object's coordinates. Attachment is
 * resolved before projection, including depth along the sight line. */
import {type V,add,sub,dot,dist,mul,cross} from '../space'
import {type Basis} from '../life/model'
import {apply,reverse} from '../handoff/geometry'
export function docking(from:Basis,to:Basis,bill:V,goal:V,gap:V,extent:number){
  if(![...bill,...goal,...gap,extent].every(Number.isFinite)||extent<=0)throw Error('Use a finite, positive size')
  for(const a of [from,to]){
    if(![a.x,a.y,a.z].every(v=>Math.abs(dot(v,v)-1)<1e-6)||!(dist(cross(a.x,a.y),a.z)<1e-6))throw Error('A rigid contact needs two right-handed frames')
  }
  const rotate=(v:V)=>apply(to,reverse(from,v))
  const vector=(v:V)=>mul(rotate(v),extent)
  const root=sub(add(goal,apply(to,gap)),vector(bill))
  const at=(p:V)=>add(root,vector(p))
  const tip=at(bill)
  return {at,root,tip,goal,gap,extent,vector,miss:dist(tip,goal)}
}
