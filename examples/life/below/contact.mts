import type {Solid} from '../../../src/construction/contact/solids.ts'
import {dot,sub,type V} from '../../../src/construction/space.ts'
import {pointAt} from '../../../src/construction/performance/actions.ts'
import {measure} from '../../../src/construction/performance/inspect.ts'
import {keyTip} from '../../../src/construction/handoff/key.ts'
import {stage} from '../lantern/check.mts'
import {single} from '../station/inspect.mts'
import {marks,clearance,port} from './answer.mts'
import type {Reply} from './ama.mts'

export function grip({ama,key,load,action}:Reply){
  const data=single(ama,stage,true,'oru')
  const {hands,notes,hits}=data
  const {contacts,failures}=measure(ama,hands,ama,hands,{key,load})
  const errors=[...notes,...hits.map(h=>h.part+' against '+h.object),...failures]
  const gap=clearance(pointAt(key)([keyTip,0,0]))
  const hit=action===marks.tap||action===marks.second
  if(gap< -1e-7)errors.push('through the glass')
  if(hit&&Math.abs(gap)>1e-7)errors.push('missed contact')
  if(!hit&&gap<1e-7)errors.push('early contact')
  const {skin,metal}=atWindow(data.q.all,ama)
  if(skin<=0)errors.push('body through glass')
  if(Math.abs(metal-gap)>1e-7)errors.push('key registration')
  return {errors,contacts,gap,skin,metal,data}
}

function furthest(part:Solid,n:V){
  const {pos}=part.mesh()
  let high=-Infinity
  for(let i=0;i<pos.length;i+=3){
    const p:V=[pos[i]!,pos[i+1]!,pos[i+2]!]
    high=Math.max(high,dot(p,n))
  }
  return high
}

/** The minimum distance to a plane over a triangle occurs on a vertex. */
function atWindow(parts:Solid[],{place}:Reply['ama']){
  const point=place.local(port.center)
  const n=sub(place.local(port.basis.x),place.local([0,0,0]))
  const ref=dot(point,n)
  let skin=Infinity,metal=Infinity
  for(const part of parts){
    const high=furthest(part,n)
    if(part.tag==='key')metal=Math.min(metal,ref-high)
    else skin=Math.min(skin,ref-high)
  }
  return {skin,metal}
}
