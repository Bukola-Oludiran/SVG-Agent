/** A directed foreground drawing can have a fixed layout on paper.
 * Use the camera axes for its body and a local lens at that pivot. The
 * shadow is the same exposed outline printed onto a second surface. */
import {type P,type V,dot} from '../../../src/construction/space.ts'
import {type BirdModel,drawBird,referencePoints,billTip,lensCentre} from '../../../src/construction/clockwork/bird.ts'
import {tips} from '../../../src/construction/clockwork/wing.ts'
import {orient} from '../../../src/construction/clockwork/form.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {depthPlan} from './shot-depth.mts'
import {fledgling,kingfisher} from './flight-ink.mts'
import {type Chick} from './copper.mts'
import {group,shove,path} from '../station/style.mts'

type Layout={x:number,y:number,size:number}
type Blue=Layout&{wing:number,bank:number,fold?:number,look?:number,shut?:number,gape?:number}
type Performer={model:BirdModel,cam:Camera,p:Layout}
type Route=(t:number)=>Performer
const origin:V=[0,0,0]
const memory=new WeakMap<Route,ReturnType<typeof depthPlan>>()

export function bluePrint(cam:Camera,p:Blue){
  const {model}=kingfisher({...p,fold:p.fold??0,look:p.look??0},origin,cam)
  return {model,cam,p}
}
export function smallPrint(cam:Camera,p:Chick){
  const {model}=fledgling(p,origin,cam)
  return {model,cam,p}
}

function lens({cam,p}:Performer){
  const screen=(v:V):P=>[p.x+dot(v,cam.x)*p.size,p.y-dot(v,cam.y)*p.size]
  return {at:cam.at,screen,depth:(v:V)=>cam.distance-dot(v,cam.eye)}
}

export function paperPlan(t:number,route:Route){
  const known=memory.get(route)
  if(known)return known
  const id=route(t).model.kind
  const sample=(f:number)=>referencePoints({model:route(f).model,unit:1,origin})
  const plan=depthPlan(t,f=>lens(route(f)),[{id,modes:['flat','solid'],sample}])
  memory.set(route,plan)
  return plan
}

function printer(actor:Performer,plot:(p:V)=>V){
  const {model,p}=actor
  const name=model.kind==='pip'?'hourbird':'fledgling'
  const render=()=>drawBird({...model,plot},'color',p.size>475?834:512)
  let ink:ReturnType<typeof render>|undefined
  return (shadow:boolean|'cast'=false,offset:Layout=p)=>{
    ink??=render()
    const art=shadow?path(ink.silhouette,'#141336','#141336',1.13):ink.art
    return group(name,shove(offset.x,offset.y,art,0,offset.size/100))
  }
}

export function paperBird(actor:Performer){
  const {model,cam,p}=actor
  const plot=orient({x:cam.x,y:cam.y,z:cam.eye})
  const screen=(v:V):P=>[p.x+p.size*plot(v)[0],p.y-p.size*plot(v)[1]]
  const eyes=[1,-1].map(side=>lensCentre(model,side))
  const eye=screen(eyes.sort((a,b)=>plot(b)[2]-plot(a)[2])[0]!)
  const bill=screen(billTip(model)),ends=tips(model).map(screen)
  function offset(d:Layout){
    const k=d.size/p.size
    const at=([x,y]:P):P=>[d.x+(x-p.x)*k,d.y+(y-p.y)*k]
    const paint=(shadow:boolean|'cast'=false)=>output(shadow,d)
    return {eye:at(eye),bill:at(bill),beak:at(bill),tips:ends.map(v=>at(v)[1]),paint}
  }
  const output=printer(actor,plot)
  return {...offset(p),offset}
}
