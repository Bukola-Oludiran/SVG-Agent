/** Contact in construction space and cover in camera space are
 * different questions. Keep separate evidence for the two answers. */
import {type V,dist} from '../../../src/construction/space.ts'
import {inspect,stage,interval,type Inspection} from '../lantern/check.mts'
import {type Take,exposure} from './score.mts'
import {perform,type Performance} from './performance.mts'
import {clearance,transit} from './clearance.mts'
import {inspectSwing} from './cabin.mts'

export type Observation=ReturnType<typeof check>

export function check(player:Performance){
  const {kind}=player
  if(kind==='exterior')return {kind,errors:[]} as const
  if(kind==='cabin'){
    const sweep=clearance(player.pose)
    const visibility=player.pose.steady?undefined:inspectSwing(player.pose.t)
    return {kind,sweep,visibility,errors:sweep.errors} as const
  }
  const f=player.pose
  const sweep=inspect(f,stage,{firstTouch:1,partner:true,cameras:[f.camera]})
  return {kind,sweep,errors:sweep.errors} as const
}

export function contactReport(player:Performance){
  const data=check(player)
  const result={scope:data.kind,errors:data.errors,ok:!data.errors.length}
  if(data.kind==='exterior')return result
  if(data.kind==='cabin')return {...result,visibility:data.visibility,arms:data.sweep.arms}
  const {contactRows,hand,pivotError,slip}=data.sweep
  return {...result,hand,contactRows,pivotError,slip}
}

type Log=ReturnType<typeof report>
function report(first:number,last:number){
  return {first,last,counts:{poses:0,adjacent:0,exteriors:0,contacts:0,pairs:0,triangles:0,coveredFace:0,behindVisor:0},
    peak:{drift:0,gap:0,slip:0,wrist:0,arm:0,pixel:0},errors:[] as {t:number,issue:unknown}[]}
}

export function audit(first:number,last:number,take:Take){
  exposure(first,take)
  exposure(last,take)
  if(last<=first)throw Error('Choose an end frame after the start')
  const log=report(first,last)
  let prior:Observation|undefined
  const marks=new Map<string,V>()
  for(let t=first;t<=last;t++){
    const page=exposure(t,take)
    const current=check(perform(page))
    if(!page.local)prior=undefined
    sample(log,current,t)
    if(current.kind==='deck')plants(log,marks,current.sweep)
    if(prior)compare(log,{prior,current},t)
    prior=current
  }
  return {...log,ok:!log.errors.length}
}

function sample({counts,peak,errors}:Log,data:Observation,t:number){
  for(const issue of data.errors)errors.push({t,issue})
  if(data.kind==='exterior'){counts.exteriors++;return}
  counts.poses++
  if(data.kind==='deck')return pads(peak,counts,data.sweep)
  if(data.visibility?.coveredFace)counts.coveredFace++
  if(data.visibility?.behindVisor)counts.behindVisor++
  for(const a of data.sweep.arms){
    peak.arm=Math.max(peak.arm,a.error)
    peak.wrist=Math.max(peak.wrist,a.wristAngle)
  }
}

function pads(peak:Log['peak'],counts:Log['counts'],r:Inspection){
  for(const pad of r.hand.received){
    peak.gap=Math.max(peak.gap,Math.abs(pad.clearance))
    peak.slip=Math.max(peak.slip,pad.slip)
    counts.contacts++
  }
  peak.arm=Math.max(peak.arm,r.armError)
  peak.wrist=Math.max(peak.wrist,r.maxWrist)
  peak.pixel=Math.max(peak.pixel,r.pixelError,r.pivotError)
  peak.drift=Math.max(peak.drift,r.floorError,r.slip)
}

function plants(log:Log,marks:Map<string,V>,r:Inspection){
  for(const {who,side,mark,print,where} of r.contactRows){
    const name=[who,side,mark,print].join('/')
    const drift=dist(marks.get(name)??where,where)
    if(drift>1e-7)log.errors.push({t:r.t,issue:'Foot slid on '+name})
    if(!marks.has(name))marks.set(name,where)
    log.peak.drift=Math.max(log.peak.drift,drift)
  }
}

function compare({counts,errors}:Log,pair:{prior:Observation,current:Observation},t:number){
  const {prior:a,current:b}=pair
  if(a.kind==='exterior'||b.kind==='exterior')return
  counts.adjacent++
  if(a.kind==='cabin'&&b.kind==='cabin'){
    const r=transit(a.sweep,b.sweep)
    counts.pairs+=r.pairs
    counts.triangles+=r.triangles
    for(const issue of r.errors)errors.push({t,issue})
    return
  }
  if(a.kind!=='deck'||b.kind!=='deck')throw Error('Check the cast across the cut')
  const r=interval(a.sweep,b.sweep)
  for(const issue of r.errors)errors.push({t,issue})
  for(const p of r.swept){
    counts.pairs+=p.pairs
    counts.triangles+=p.triangles
  }
}
