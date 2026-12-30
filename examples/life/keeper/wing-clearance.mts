/** Check Pip only in shots with a world placement. His painted flights
 * over the city have no depth relative to the actors. A feather is a
 * moving spar, not a filled rectangle between its bounding corners. */
import {type V,dist} from '../../../src/construction/space.ts'
import {cutsWall,separation,type SetParts} from '../../../src/construction/contact/scenery.ts'
import type {Hit} from '../../../src/construction/contact/solids.ts'
import type {Frame} from './timeline.mts'
import type {Pair} from './acting.mts'
import {across} from './bridge.mts'
import {voyage} from './camera.mts'
import {bird} from './flight.mts'

export function guide(f:Frame,pair:Pair){
  function inWorld(){
    if(f.id==='door'){
      const {q,point}=across(f.w)
      return {q,at:point.world}
    }
    if(f.id==='spark'||f.id==='offer'){
      const {q,dock}=bird(f,voyage(f),pair)
      if(!dock)throw Error('Place the bird in the key frame')
      return {q,at:(p:V)=>pair.a.m.place.world(dock.at(p))}
    }
  }
  const placed=inWorld()
  if(!placed)return []
  const {q,at}=placed
  const segments=[{name:'bill',a:q.beak,b:q.eye},{name:'body',a:q.eye,b:q.pos(39,-9,2)},
    ...q.toes.map((p,i)=>({name:'claw '+i,a:q.here,b:p}))]
  for(const far of [false,true])for(let i=0;i<8;i++){
    const {root,tip}=q.feather(i,far)
    segments.push({name:(far?'far':'near')+' feather '+i,a:root,b:tip})
  }
  return segments.map(({name,a,b})=>({name,a:at(a),b:at(b)}))
}

export function guideCheck(set:SetParts,segments:ReturnType<typeof guide>,centers:V[]){
  const hits:Hit[]=[]
  let bound=Infinity
  for(const {name,a,b} of segments){
    const fail=(at:V,object:string)=>hits.push({actor:'pip',side:'flight',part:name,object,at,space:'world'})
    for(const w of set.walls){
      const u=w.frame.local(a),v=w.frame.local(b)
      const lo:V=[Math.min(u[0],v[0]),Math.min(u[1],v[1]),Math.min(u[2],v[2])]
      const hi:V=[Math.max(u[0],v[0]),Math.max(u[1],v[1]),Math.max(u[2],v[2])]
      const gap=separation(w,{lo,hi})
      if(w.kind==='arch')bound=Math.min(bound,Math.max(0,gap))
      if(gap>=0)continue
      const hit=cutsWall(w,[u,v,u])
      if(hit)fail(w.frame.world(hit),w.name)
    }
    for(const p of [a,b]){
      const floor=set.floor(p)
      if(floor&&floor.edge>=0&&p[1]<floor.top-1e-7&&p[1]>=floor.top-floor.depth)fail(p,floor.name)
      for(const [i,c] of centers.entries())if(dist(c,p)<.20)fail(p,(i?'ama':'oru')+'/skull core')
    }
  }
  return {hits,segments:segments.length,rimBound:Number.isFinite(bound)?bound:null}
}
