/** The same perspective camera projects the flight path and every vertex.
 * Keep reciprocal depth for the part test, including points off the axis. */
import {type P,type V,add,rad,clamp} from '../../../src/construction/space.ts'
import {type BirdPosition,billTip,lensCentre,rig,drawBird} from '../../../src/construction/clockwork/bird.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {bird} from '../station/pip.mts'
import {shove,group} from '../station/style.mts'
import {hubCentre} from '../../../src/construction/clockwork/wing.ts'
import {type Build} from '../../../src/construction/clockwork/bird.ts'
import {checkHub} from './mask-check.mts'
import {type Chick} from './copper.mts'

export type Blue={wing:number,bank:number,fold:number,look:number,shut?:number,gape?:number}
export function kingfisher(f:Blue,origin:V,cam:Camera):BirdPosition{
  const q=bird(f.wing,[[0,0,0],[0,0,0]])
  const phase=Math.atan2(q.flap(0),q.flap(-Math.PI/1.49))
  const roll=q.lean-f.bank+cam.roll
  // The station rig exposes the axle direction. Its vertical component
  // is minus the sine of bank throughout this pre-landing motion.
  const bank=-Math.asin(clamp(q.normal[1],-1,1))/rad
  const pitch={yaw:q.yaw,bank,roll,nod:q.nod,tilt:q.look+f.look}
  const pose={...pitch,phase,t:q.t,gape:f.gape??q.gape,shut:f.shut??q.shut,look:f.look*.12,
    fan:q.fan,fold:f.fold,tuck:.936}
  return {origin,unit:.42,model:rig('pip',pose)}
}

export function fledgling(chick:Chick,origin:V,cam:Camera):BirdPosition{
  const pose={...chick,roll:chick.roll-cam.roll,fold:.08,tuck:chick.fold}
  return {origin,unit:.319,model:rig('copper',pose)}
}

export function liveBird(cam:Camera,{model,unit,origin}:BirdPosition,t:number){
  const d=cam.depth(origin),size=unit*cam.focal/d
  const [x,y]=cam.screen(origin)
  const world=(local:V)=>add(origin,local,unit*.01)
  const point=(p:V)=>cam.screen(world(p))
  const plot=(p:V):V=>{
    const [a,b]=point(p)
    return [(a-x)/size,(y-b)/size,(d/cam.depth(world(p))-1)*d/unit]
  }
  const lenses=[1,-1].map(s=>lensCentre(model,s))
  const eye=point(lenses.sort((a,b)=>plot(b)[2]-plot(a)[2])[0]!)
  const beak:P=point(billTip(model))
  const checked:string[]=[]
  const paint=()=>expose({...model,plot},{size,x,y},{t,checked})
  return {eye,beak,paint,checked}
}

type Sheet={t:number,checked:string[]}
function verifyHub(m:Build,ink:ReturnType<typeof drawBird>,{t,checked}:Sheet){
  const port=m.plot(hubCentre(m,1)),other=m.plot(hubCentre(m,-1))
  if(Math.abs(port[2]-other[2])<.44)return
  const near=port[2]>other[2]
  const name=near?'hub-port':'hub-starboard'
  const point=ink.sites[name]
  const shot=t<1249?'drop':t<1387?'dive':'lift'
  if(!point)throw Error([shot,m.kind,t,'no visible '+name].join(' / '))
  checkHub({shot,part:m.kind,frame:t},ink.art,{name,point})
  if(!checked.includes(name))checked.push(name)
}

function expose(m:Build,p:{x:number,y:number,size:number},sheet:Sheet){
  const ink=drawBird(m,'color',654)
  verifyHub(m,ink,sheet)
  const name=m.kind==='pip'?'hourbird':'fledgling'
  return group(name,shove(p.x,p.y,ink.art,0,p.size/100))
}
