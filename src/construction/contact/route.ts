/** Resolve poses in 3D before any camera, shading or visibility test.
 * A free hand follows its wrist. A loaded hand and its key are one
 * moving frame, with the pressure pads still in key coordinates. */
import {type V,add,sub,mul,norm,rad,turn,perpendicular,cross,clamp,lerp,tau} from '../space'
import {type Basis,type LifeInput} from '../life/model'
import {shoulderPivot} from '../life/shoulder'
import {chestFrame} from '../life/surface'
import {type LifeSide} from '../life/cues'
import type {HandSpec} from '../handoff/hand'
import {apply,change} from '../handoff/geometry'
import {bow,spindle} from '../handoff/grip'
import {keyTip} from '../handoff/key'
import {windingPose} from '../winding/grip'
import {workingElbow} from '../winding/reach'
import {type Probe,type Envelope,handProbes,handGap} from './envelope'
import {violation} from './rules'

type Test={gap:number,part:string}
export type Clearance={mode:'free'|'carry',before:number,after:number,part:string,amount:number}
function along<T>(mode:Clearance['mode'],at:(u:number)=>T,evaluate:(p:T)=>Test){
  const first=at(0),start=evaluate(first)
  const padding=.012,feather=.07
  const free=Math.max(0,start.gap+feather-padding)
  const target=padding+free*free/(4*feather)
  const result=(pose:T,q:Test,u:number)=>{
    const error=violation({kind:'clear',gap:q.gap,margin:padding})
    if(error)throw Error('Cannot resolve '+mode+' '+q.part+' ('+error+'). Adjust the elbow or the prop path.')
    const clearance:Clearance={mode,before:start.gap,after:q.gap,part:q.part,amount:u}
    return {pose,clearance}
  }
  if(start.gap>=padding+feather)return result(first,start,0)
  let lo=0,hi=1,best=at(1),end=evaluate(best)
  if(end.gap<target){
    // A turn can meet an obstacle on the far side of a valid channel.
    // Test intermediate directions before declaring the pose blocked.
    for(let i=1;i<16;i++){
      const u=i/16,p=at(u),q=evaluate(p)
      if(q.gap>=padding&&q.gap>end.gap){hi=u;best=p;end=q}
      if(end.gap>=target)break
    }
    if(end.gap<target)return result(best,end,hi)
  }
  for(let i=0;i<15;i++){
    const mid=(lo+hi)/2,pose=at(mid),trial=evaluate(pose)
    if(trial.gap>=target){hi=mid;best=pose;end=trial}
    else lo=mid
  }
  return result(best,end,hi)
}

type Direction={swing:number,bend:number,out:number,inward:number,twist:number}
/** Arm lengths never change. Outside the trunk, leave the authored
 * swing alone. Across the trunk, bring the elbow forward before crossing.
 * At the hip, open the elbow laterally and soften the inward sweep. */
export function freeArc(job:LifeInput,body:Envelope,side:LifeSide,d:Direction,
  spec:Omit<HandSpec,'wrist'|'basis'>,prop:Probe[]=[]){
  const {pose}=job,s=side==='left'?1:-1
  const pivot=shoulderPivot(pose,side)
  const chest=chestFrame(pose)
  const {swing,bend,out,inward,twist}=d
  const ray=(angle:number,lateral:number)=>apply(chest,norm([s*lateral,-Math.cos(angle*rad),Math.sin(angle*rad)]))
  const across=clamp((-inward-.4)/1.1),front=across*across*(3-2*across)
  const probes=handProbes({...spec,wrist:pivot.wrist,basis:chest})
  function at(u:number){
    const upper=ray(swing+u*lerp(9,48,front),out+u*lerp(.627,.205,front))
    const lower=ray(swing+bend+u*lerp(6,0,front),inward+u*lerp(.521,.038,front))
    const travel=add(mul(upper,pivot.upper),lower,pivot.lower)
    let joint=pivot.joint
    for(let i=0;i<11;i++)joint=pivot.at(add(joint,travel),'follow').joint
    const pole=add(joint,upper,pivot.upper),wrist=add(pole,lower,pivot.lower)
    const z=turn(perpendicular(lower,mul(chest.x,-s)),lower,s*twist)
    const basis={x:cross(lower,z),y:lower,z}
    return {wrist,basis,pole,joint,spec:{...spec,wrist,basis}}
  }
  const {pose:q,clearance}=along('free',at,q=>{
    const hit=handGap(body,q,probes,prop)
    if(!body.ama)return hit
    // Ama's puffed upper sleeve reaches the apron before the lower
    // cuff does. Fit the free elbow at the outer roll, below the join.
    const gap=body.gap(add(q.pole,sub(q.joint,q.pole),.08),.292)
    return gap<hit.gap?{gap,part:'upper sleeve'}:hit
  })
  return {...q,clearance}
}

/** Rings, barrel and teeth are obstacles to the free hand. The metal
 * itself must also clear the coat. */
const metal:Probe[]=[]
for(let i=0;i<12;i++)metal.push({part:'bow',at:[bow.center+bow.radius*Math.cos(tau*i/12),bow.radius*Math.sin(tau*i/12),0],r:.058})
for(let i=0;i<=10;i++)metal.push({part:'barrel',at:[lerp(-.333,keyTip,i/10),0,0],r:spindle.radius+.019})
for(const x of [.49,.613])for(const y of [.067,.157])metal.push({part:'bit',at:[x,y,0],r:.074})
export const metalProbes=(at:(p:V)=>V)=>metal.map(p=>({...p,at:at([...p.at])}))
function bowGrip(actor:LifeInput['actor']){
  const rigid=windingPose(0,0,actor)
  return {rigid,held:handProbes(rigid)}
}
const fitted={sena:bowGrip('sena'),oru:bowGrip('oru'),ama:bowGrip('ama')}
export function carryArc(job:LifeInput,body:Envelope,center:V,basis:Basis){
  const chest=chestFrame(job.pose)
  const {rigid,held}=fitted[job.actor]
  const frame=change(rigid.basis,p=>apply(basis,p))
  const parts=metalProbes(p=>apply(basis,p))
  function at(u:number){
    const origin=add(center,apply(chest,[-.237,0,.493]),u)
    const wrist=add(origin,apply(basis,rigid.wrist))
    const pole=workingElbow(job,{wrist,frame,hand:{spec:rigid}})
    return {wrist,basis:frame,pole,origin}
  }
  const {pose,clearance}=along('carry',at,q=>{
    let hit=handGap(body,q,held)
    for(const p of parts){
      const gap=body.gap(add(q.origin,p.at),p.r)
      if(gap<hit.gap)hit={part:p.part,gap}
    }
    return hit
  })
  const obstruct=parts.map(p=>({...p,at:add(pose.origin,p.at)}))
  return {center:pose.origin,basis,obstruct,clearance,pole:pose.pole}
}
