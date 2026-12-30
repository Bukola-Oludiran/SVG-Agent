import {type V,Y,add,sub,dot} from '../space'
import {legs,rest} from './feet'
import {flight,hubCentre} from './wing'
import {optics} from './optics'
import {crest,bill,facePaint,chestPaint} from './crown'
import {type Plot,type Form,type Finish,world,place,revolve,along,egg,skin,orient} from './form'
import {printForm} from './print'
import {camera} from '../life/model'

export type Species='pip'|'copper'
export type FlightPose={yaw:number,bank:number,roll:number,nod:number,tilt:number,
  gape:number,shut:number,look:number,tuck?:number,phase:number,fan:number,fold:number,t:number}
export const still:FlightPose={yaw:0,bank:0,roll:0,nod:0,tilt:0,gape:0,shut:0,look:0,phase:1.93,fan:.931,fold:0,t:7}
export type Build={kind:Species,q:FlightPose,feet:V[],plot:Plot,body:Form,head:Form}
export type Viewpoint={azimuth:number,elevation:number,pass:Finish}

export function rig(kind:Species,q:FlightPose){
  const yaw=revolve(world,Y,q.yaw)
  const bank=revolve(yaw,yaw.x,q.bank)
  const body=revolve(bank,bank.z,q.roll)
  const neck=place(body,kind==='pip'?[-20,32,0]:[-18,34,0])
  const turn=revolve(neck,neck.y,q.tilt)
  const head=revolve(turn,turn.z,q.nod)
  return {kind,body,head,q,feet:rest(body,q.tuck??q.fold)}
}

export function frozen(kind:Species,q:Viewpoint){
  const eye=camera(q.azimuth,q.elevation)
  const plot=orient({x:eye.x,y:eye.y,z:eye.eye})
  const model={...rig(kind,{...still,fold:.09}),plot}
  return drawBird(model,q.pass,760)
}

export function drawBird(model:Build,pass:Finish,density:number){
  return printForm(shell(model),pass,density)
}

function shell(m:Build){
  const {head,body,plot,kind}=m
  const base=kind==='pip'?'@king':'@sunset12'
  const chest:V=kind==='pip'?[36,32,27]:[39,32,31]
  const skull:V=kind==='pip'?[25,24,23]:[32,29,28]
  const torso=skin(plot,{name:'breast',base,pattern:chestPaint(kind)},egg(body,chest,true))
  const crown=skin(plot,{name:'head',base,pattern:facePaint(kind)},egg(head,skull))
  return [torso,crown,...optics(m,1),...optics(m,-1),...bill(m),...crest(m),...flight(m),...legs(m)]
}

/** A thin proposal puts the near and far axle in the same drawing plane.
 * Preserve a single surface only if both endpoints still project there. */
export type BirdModel=ReturnType<typeof rig>
export type BirdPosition={model:BirdModel,origin:V,unit:number}
export function referencePoints({model,origin,unit}:BirdPosition){
  const actual=(p:V)=>add(origin,p,unit*.01)
  const radial=(s:number)=>hubCentre(model,s)
  const hub=(s:number)=>({name:s>0?'port hub':'starboard hub',world:actual(radial(s)),flat:actual(radial(0))})
  const tip=actual(billTip(model))
  const local=dot(model.body.z,sub(tip,origin))
  return {points:[hub(1),hub(-1),{name:'beak',world:tip,flat:add(tip,model.body.z,-local)}]}
}
export function billTip({head,kind}:BirdModel){
  return along(head,kind==='pip'?[-61,-11,0]:[-66,-8,0])
}
export function lensCentre({head,kind}:BirdModel,side:number){
  const pip=kind==='pip',r=pip?9.76:15.37
  const facing=revolve(head,head.y,side*(pip?-31:-29))
  return along(facing,[0,1,side*((pip?22.06:26)+r*.436)])
}
