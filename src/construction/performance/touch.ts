/** Bring two hands together on their actual skin. A separating plane
 * gives a common point and keeps every other point on its own side.
 * No parent/child switch, scaling or inferred change of prop owner. */
import {type V,add,sub,dot,mul,norm,turn,Y,O} from '../space'
import {type Character,type HandSpec,articulate} from '../handoff/hand'
import {type Placement} from '../travel/course'
import {finishHand} from '../handoff/details'
import {change} from '../handoff/geometry'
import {type MovingHand} from './actions'

function edge(who:Character,h:HandSpec,d:V){
  const q=finishHand(articulate(who,h))
  let best=-Infinity,point=O,part=''
  for(const s of q.surfaces)for(const row of s.rows)for(const v of row){
    const k=dot(v,d)
    if(k>best){best=k;point=v;part=s.name}
  }
  if(!part)throw Error('Empty hand')
  return {point,part,actor:who,side:h.side}
}
export function meet(a:Character,left:HandSpec,b:Character,right:Omit<HandSpec,'wrist'>,direction:V,gap=0){
  if(a===b||gap<0||!Number.isFinite(gap)||dot(direction,direction)<1e-12)throw Error('Invalid hand contact')
  const normal=norm(direction)
  const first=edge(a,left,normal)
  const second=edge(b,{...right,wrist:O},mul(normal,-1))
  const point=add(first.point,normal,gap)
  return {first,second:{...second,point},normal,gap,one:left,two:{...right,wrist:sub(point,second.point)}}
}
export function localHand(h:HandSpec,p:Placement):MovingHand{
  const basis=change(h.basis,v=>turn(v,Y,-p.yaw)),wrist=p.local(h.wrist)
  return {wrist,basis,spec:{...h,basis,wrist}}
}
