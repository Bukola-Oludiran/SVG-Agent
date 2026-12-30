/** Fit both legs, drive the arms from the rib cage and let the clavicles
 * follow. The camera does not choose the knee or the elbow direction. */
import {type V,add,lerp,mix} from '../space'
import {stage,type LifeInput} from '../life/model'
import {type LifeSide} from '../life/cues'
import {freeArc,carryArc} from '../contact/route'
import {envelope} from '../contact/envelope'
import {chestFrame} from '../life/surface'
import type {HandSpec} from '../handoff/hand'
import {apply,change,spin} from '../handoff/geometry'
import {connectArm} from '../handoff/reach'
import {windSupport} from '../winding/grip'
import {stand} from '../response/stage'
import {openArms} from '../response/support'
import {type Motion,sign} from './stride'

/** Joint directions for leaving a run. Rotations and the prop centre
 * are relative to the moving chest. The feet retain their own pivots. */
export type Arc={swing:number,bend:number,out:number,inward:number,twist:number,curl:number}
export type FollowThrough={
  blend:number,pelvis:V,ribs:V,left:Arc,right:Arc,
  bow?:{offset:V,angles:V}
}
export type Drive={
  head:V,lean?:number,bank?:number,turn?:number,energy?:number,
  /** Hold the transfer key on its three measured pads. */
  key?:boolean, carrier?:LifeInput['actor'], balance?:number,finish?:FollowThrough
}
/** Open to closed, using the actor's own hand dimensions. */
import {handSize} from '../life/company'
export function swingHand(actor:LifeInput['actor'],side:LifeSide,curl:number):Omit<HandSpec,'wrist'|'basis'>{
  const s=sign(side)
  return {side,size:handSize(actor),tension:.179+.34*curl,cup:.255+.143*curl,
    thumb:[27+26*curl,35+14*curl,13+11*curl,8+12*curl],
    fingers:[[-6,11,13,6],[-1,14,18,8],[4,17,23,11],[10,22,29,14]].map(([spread,x,y,z],i)=>
      [-s*spread!*(1-.612*curl),x!+(47+2.16*i)*curl,y!+58*curl,z!+30*curl]) as HandSpec['fingers']}
}
export function runStance(job:LifeInput,m:Motion,d:Drive){
  const ama=job.actor==='ama',w=m.wave(.138),p=m.wave(-.182)
  const lean=d.lean??(ama?15:20),bank=d.bank??0,energy=d.energy??1
  const yaw=w*(ama?-8.46:-10.42)
  let pelvis:V=[yaw,9.4+2.34*m.air,2.84*p+bank*.23]
  let ribs:V=[-yaw+(ama?9:12.58)*energy*m.wave(.062)+(d.turn??0),
    lean+2.283*Math.sin((m.phase-.083)*2*Math.PI)-m.air*1.74,bank*.78-4.267*p]
  if(d.finish){
    if(!(d.finish.blend>=0&&d.finish.blend<=1))throw Error('Use a blend between 0 and 1')
    pelvis=mix(pelvis,d.finish.pelvis,d.finish.blend)
    ribs=mix(ribs,d.finish.ribs,d.finish.blend)
  }
  const stance=stand(job,{root:m.root,pelvis,ribs,feet:m.feet,spread:ama?6:4},d.head)
  return {...stance,pelvis,ribs}
}
export function running(job:LifeInput,m:Motion,d:Drive){
  const stance=runStance(job,m,d),{pose}=stance.job
  const chest=chestFrame(pose),ama=job.actor==='ama'
  if(d.carrier!==undefined&&d.key!==undefined&&d.key!==(job.actor===d.carrier))
    throw Error('Conflicting key and carrier instructions')
  const carry=d.carrier===undefined?d.key??false:job.actor===d.carrier
  const level=d.energy??1,balance=d.balance??m.air
  const body=envelope(stage(stance.job))
  function arm(side:LifeSide){
    const s=sign(side)
    const k=-m.wave(.076)*s,lag=-m.wave(-.017)*s
    const arc=d.finish?.[side]
    const blend=(v:number,key:keyof Arc)=>arc?lerp(v,arc[key],d.finish!.blend):v
    const swing=blend((5+(ama?36:51)*k*level)+balance*(k*26+8),'swing')
    const bend=blend(78+12*lag+14*level-26*balance+13*(1-k*k),'bend')
    const reach=ama?.356:.227
    const out=blend(reach+.095*(1-k)+.699*balance,'out')
    const inward=blend((ama?-.063:-.102)-.298*k+.15*balance,'inward')
    const twist=blend(9.67+8.5*lag+balance*31,'twist')
    const curl=blend(lerp(.894+.089*lag,.107,balance),'curl')
    const spec=swingHand(job.actor,side,curl)
    return freeArc(stance.job,body,side,{swing,bend,out,inward,twist},spec,side==='left'?carried?.obstruct:undefined)
  }
  const travel=m.wave(.05)
  const bow=d.finish?.bow
  const adjust=(v:V,p?:V)=>p?mix(v,p,d.finish!.blend):v
  const center=add(pose.points.waist!,apply(chest,adjust([-.061-.06*balance,.589+.187*travel+.116*balance,1.292+.056*travel],bow?.offset)))
  const basis=change(spin(adjust([-43-4.372*m.wave(-.06),-21+3.367*m.wave(.011),-7+6.35*travel-7.188*balance],bow?.angles)),v=>apply(chest,v))
  const carried=carry?carryArc(stance.job,body,center,basis):undefined
  const l=arm('left'),r=carried?undefined:arm('right')
  const grip=carried?windSupport({center:carried.center,basis,share:1,bearing:0,resistance:0,open:0,cradle:0,left:l},job.actor):
    openArms(job.actor,r!.spec,l.spec)
  const left=connectArm(stance.job,grip.left,l.pole)
  const right=connectArm(left.job,grip.right,carried?.pole??r!.pole)
  const clearance={left:l.clearance,right:carried?.clearance??r!.clearance}
  const {v,job:result}=right
  return {left:{...left,job:result,v},right,v,job:result,grip,stance,clearance}
}
