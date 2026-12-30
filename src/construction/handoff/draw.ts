import {type V,sub} from '../space'
import {type Drawing,travel,loft} from './geometry'
import {camera} from '../life/model'
import {tools} from '../life/ink'
import {renderBust} from '../life/head'
import {gripGuide} from './guide'
import {finishHand} from './details'
import {sleeve} from './sleeve'
import {printHands} from './print'
import {clockKey} from './key'
import type {Reach} from './reach'
import type {Support} from './load'
export type Exchange={model:Support,oru:Reach,ama:Reach}
export function layers(scene:Exchange){
  const q=clockKey()
  const {model}=scene
  function include(a:Drawing,b:Drawing){
    a.surfaces.push(...b.surfaces);a.lines.push(...b.lines)
  }
  for(const hand of [model.give,model.take])include(q,finishHand(hand.hand))
  const src=travel(q,model.at)
  for(const arm of [scene.oru,scene.ama])include(src,sleeve(arm))
  return src
}
export function figures(scene:Exchange){
  const paint=(arm:Reach)=>{
    const shade=['ink','shadows','color'].includes(arm.v.job.pass)
    const model=shade?travel(arm.seat.hand.drawing,scene.model.at):undefined
    const cast=model?[...sleeve(arm).surfaces,...model.surfaces].map(loft):undefined
    return renderBust(tools(arm.v),{},arm.side,cast)
  }
  return {oru:paint(scene.oru),ama:paint(scene.ama)}
}
export function exchange(scene:Exchange,options:{center?:V,azimuth?:number,elevation?:number,scale?:number,weight?:number,prefix?:string}={}){
  const {job}=scene.oru.v
  const {center=scene.model.at([0,0,0]),azimuth=job.azimuth,elevation=job.elevation,
    scale=job.quality==='detailed'?801:300,weight=1,prefix}=options
  const view=camera(azimuth,elevation)
  const src=travel(layers(scene),p=>sub(p,center))
  const q=printHands(src,{...view,z:view.eye},{scale,weight,pass:job.pass,prefix})
  const [x,y]=view.pt(center)
  const art=`<g transform="translate(${x.toFixed(4)} ${y.toFixed(4)})">${q.art}</g>`
  const guided=job.pass==='structure'
    ?`<g opacity=".26">${art}</g>`+gripGuide(scene,view.pt)
    :art
  return {...q,view,offset:[x,y] as const,art:guided,relative:q.art}
}
