/** The hall and lock sit in the set. The distant background is drawn in
 * camera coordinates. Its three scrolling layers have independent speeds. */
import {type DepthPart, type DepthMode} from '../../../src/construction/camera-depth.ts'
import {type V,type P} from '../../../src/construction/space.ts'
import {depthPlan,clockSize} from './shot-depth.mts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {deep,warmth} from './ether.mts'
import {group,shove} from '../station/style.mts'

export const hub:V=[0,-21.7,4.6]
export const lockUnit=.01934
export const dome:V=[0,-4,-6.9]
export const towers:V[]=[[32.1,-4.9,-5.8],[-32.1,-4.9,-5.8],[20.1,-13.5,1.6],[-20.1,-13.5,1.6]]
export const towerSize=(i:number)=>i<2?1:.672

function section(id:string,anchors:V[],delta:(i:number)=>number):DepthPart{
  const points=anchors.map(([x,y,z],i)=>({
    name:id+' surface '+i,world:[x,y,z+delta(i)] as V,flat:[x,y,z] as V
  }))
  return {id,modes:['solid','flat'],sample:()=>({points})}
}
const pane:V=[0,dome[1]+1,dome[2]+8.1]
const windows:DepthPart={id:'windows',parent:'dome',modes:['flat'],sample:()=>({
  points:[{name:'paint',world:pane,flat:pane}]
})}
const set=[section('dome',[dome],()=>8.1),section('turrets',towers,i=>5.3*towerSize(i)),
  section('lock',[hub],()=>lockUnit*clockSize.lo),windows]

const screen=()=>({at:[0,0,2] as V,screen:([x,y]:V):P=>[x,y],depth:([,,z]:V)=>2-z})
const speed=(day:boolean)=>day?3.68:.87
const start=(day:boolean)=>day?1573:88
function skyline(day:boolean):DepthPart{
  const rates=day?[.516,.668,1]:[.291,.523,.816]
  return {id:'skyline',modes:['flat','layers'],sample:t=>{
    const drift=(t-start(day))*speed(day)
    const points=rates.map((r,i)=>{
      const world:V=[drift*r,0,0]
      return {name:'bank '+i,world,layers:world,flat:[drift*rates[1]!,0,0] as V}
    })
    return {points}
  }}
}

export type StationPlan={decisions:ReturnType<typeof depthPlan>}&Record<'dome'|'turrets'|'lock'|'windows'|'skyline',DepthMode>
type Path=(t:number)=>Camera
const plans=new WeakMap<Path,StationPlan>()

export function survey(t:number,camera:Path):StationPlan{
  const existing=plans.get(camera)
  if(existing)return existing
  const air=depthPlan(t,screen,[skyline(t>1000)])
  const shapes=depthPlan(t,camera,set)
  const decisions=[...air,...shapes]
  const modes=Object.fromEntries(decisions.map(p=>[p.id,p.mode]))
  const plan={...modes,decisions} as StationPlan
  plans.set(camera,plan)
  return plan
}

export function skylineArt(t:number,height:number,mode:DepthMode){
  const day=t>1000,paint=day?warmth:deep
  const d=speed(day)*(mode==='layers'?t:start(day))
  const layers=paint(t,height,d)
  const drift=(t-start(day))*speed(day)*(day?.668:.523)
  const art=mode==='flat'?shove(-drift,0,layers.Distance):layers.Distance
  layers.Distance=group('skyline-'+mode,art)
  return layers
}
