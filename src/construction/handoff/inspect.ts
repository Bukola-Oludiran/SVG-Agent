/** Audit in key coordinates. The lock points are measured on the
 * uncompressed pads and retained as pressure changes. Re-measure the
 * actual printed triangles on both sides, including the interior of
 * each contact patch. This catches separation and lateral motion. */
import {type V,dist,length,sub,add,cross,Y,O} from '../space'
import {clockKey} from './key'
import {articulate} from './hand'
import {held,holding,receiving,gap} from './grip'
import {collider,clash,distanceTo} from './collisions'
import {finishHand} from './details'
import {sleeve} from './sleeve'
import type {Exchange} from './draw'
import {travel} from './geometry'
import type {Reach} from './reach'
import type {ArmSeat} from './load'

let cache:ReturnType<typeof inspectionKit>|undefined
function inspectionKit(){
  const anchors=new Map<string,V>()
  for(const a of ['oru','ama'] as const){
    const h=articulate(a,held(a))
    for(const n of a==='oru'?holding:receiving)anchors.set(a+'-'+n,gap(h,n).point)
  }
  const prop=clockKey().surfaces.map(collider)
  return {anchors,prop}
}
function digitLengths(a:ArmSeat){
  return a.joints.flatMap(d=>d.points.slice(1).map((p,i)=>dist(p,d.points[i]!)))
}
export function inspectTransfer(scene:Exchange){
  const {prop,anchors}=cache??=inspectionKit()
  const {model,oru,ama}=scene
  function inspect(arm:Reach){
    const s=arm.seat,giving=s.actor==='oru',grip=giving?'bow':'barrel'
    const hand=finishHand(s.hand)
    const cuff=travel(sleeve(arm),model.local)
    const tool=prop.find(x=>x.name===grip)!
    const contacts=s.contacts.map(c=>{
      const name=s.actor+'-'+c.part
      const skin=hand.surfaces.find(x=>x.name===c.part)!
      const fixed=anchors.get(name)!
      const pad=distanceTo(fixed,collider(skin)),key=distanceTo(fixed,tool)
      // Check a round trip through world space, independently of the
      // camera. A contact reference must stay at its original station.
      const slip=dist(fixed,model.local(model.at(c.point)))
      return {part:c.part,site:fixed,world:model.at(fixed),normal:c.normal,grip,
        pressure:c.load,compression:c.flatten,patch:c.patch,pad,key,slip}
    })
    const handProp=clash([...hand.surfaces,...cuff.surfaces],prop)
    const fingers:typeof handProp=[]
    const groups=s.hand.digits.map(d=>hand.surfaces.filter(p=>p===d.pad||p.name===d.id+'-nail'))
    const trees=groups.map(g=>g.map(collider))
    for(const [i,g] of groups.entries())fingers.push(...clash(g,trees.slice(i+1).flat()))
    const palm=hand.surfaces.filter(p=>!p.name.endsWith('nail'))
    const missing=s.load>0?Math.abs((giving?holding:receiving).length-contacts.length):0
    return {
      info:{...arm.report,weight:s.load,wristTorque:s.torque,contactCount:contacts.length,contacts,
        bones:digitLengths(s),missing,reachError:Math.max(arm.report.error,dist(arm.chain.c,s.wrist))},
      hits:[...handProp,...fingers],palm,
    }
  }
  const a=inspect(oru),b=inspect(ama)
  const hits=[...a.hits,...b.hits,...clash(a.palm,b.palm.map(collider))]
  const bearings=[...a.info.contacts,...b.info.contacts]
  const maxGap=Math.max(0,...bearings.flatMap(c=>[c.pad,c.key]))
  const maxSlip=Math.max(0,...bearings.map(c=>c.slip))
  const maxReach=Math.max(a.info.reachError,b.info.reachError)
  const force=dist(add(model.take.force,model.give.force),Y)
  const net=[model.give,model.take].reduce((m,s)=>add(m,add(cross(sub(s.wrist,model.mass),s.force),s.torque)),O)
  const moment=length(net)
  const ok=!hits.length&&maxGap<1e-6&&maxSlip<1e-6&&maxReach<1e-6&&force<1e-9&&moment<1e-9
    &&!a.info.missing&&!b.info.missing
  return {ok,oru:a.info,ama:b.info,maxGap,maxSlip,maxReach,force,moment,hits,center:model.mass}
}
export type TransferCheck=ReturnType<typeof inspectTransfer>
