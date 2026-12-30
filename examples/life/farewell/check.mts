import {type V,dist} from '../../../src/construction/space.ts'
import {inspect,stage,interval,type Inspection} from '../lantern/check.mts'
import {type Take,exposure} from './score.mts'
import {poseFor} from './drawing.mts'
import type {Performance} from './stage.mts'

export function check(frame:Performance){
  return inspect({...frame,load:'light'},stage,{firstTouch:1,partner:true,cameras:[frame.camera]})
}

function report(first:number,last:number){
  return {first,last,counts:{frames:0,exteriors:0,adjacent:0,contacts:0,plants:0,pairs:0,triangles:0},
    peak:{drift:0,gap:0,slip:0,misalignment:0,wrist:0,arm:0},
    errors:[] as {tick:number,issue:unknown}[]}
}
type Report=ReturnType<typeof report>

function plants(result:Report,prints:Map<string,V>,r:Inspection){
  for(const {who,mark,side,print,where} of r.contactRows){
    const id=[who,side,mark,print].join('.')
    const drift=dist(prints.get(id)??where,where)
    if(drift>1e-7)result.errors.push({tick:r.t,issue:'Plant slid on '+id})
    result.peak.drift=Math.max(drift,result.peak.drift)
    result.counts.plants++
    if(!prints.has(id))prints.set(id,where)
  }
}

function sample(result:Report,r:Inspection){
  const {counts,peak,errors}=result
  counts.frames++
  for(const issue of r.errors)errors.push({tick:r.t,issue})
  for(const pad of r.hand.received){
    peak.gap=Math.max(peak.gap,Math.abs(pad.clearance))
    peak.slip=Math.max(peak.slip,pad.slip)
    counts.contacts++
  }
  peak.misalignment=Math.max(peak.misalignment,r.pixelError,r.pivotError)
  peak.drift=Math.max(peak.drift,r.slip,r.floorError)
  peak.wrist=Math.max(peak.wrist,r.maxWrist)
  peak.arm=Math.max(peak.arm,r.armError)
}

function between(result:Report,before:Inspection,now:Inspection){
  const sweep=interval(before,now)
  result.counts.adjacent++
  for(const pair of sweep.swept){
    result.counts.pairs+=pair.pairs
    result.counts.triangles+=pair.triangles
  }
  for(const issue of sweep.errors)result.errors.push({tick:now.t,issue})
}

export function audit(first:number,last:number,take:Take){
  exposure(first,take)
  exposure(last,take)
  if(last<=first)throw Error('Choose an end frame after the start')
  const result=report(first,last),prints=new Map<string,V>()
  let previous:Inspection|undefined
  for(let i=first;i<=last;i++){
    const pose=poseFor(exposure(i,take))
    if(!pose){
      result.counts.exteriors++
      previous=undefined
      continue
    }
    const r=check(pose)
    sample(result,r)
    plants(result,prints,r)
    if(previous)between(result,previous,r)
    previous=r
  }
  return {...result,ok:result.errors.length===0}
}
