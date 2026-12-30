/** Replay a sparse Life pose in the film wardrobe. Read the glove axes
 * from the metacarpals. Keep elbows, knees and foot directions in the
 * source pose. The same articulated hand and coat draw every pass. */
import {add,sub,mul,dist,clamp,mix,dot} from '../space'
import {type Stage,basis} from './model'
import {type LifeSide} from './cues'
import {last} from './last'
import {character} from './cast'
import {sole,shoe} from '../winding/step'
import {drawWorkingPose} from '../winding/print'
import {swingHand} from '../travel/runner'
import {connectArm} from '../handoff/reach'
import {openArms} from '../response/support'
import {furniture} from './seat'
import {tools} from './ink'

export function dressPose(v:Stage){
  const job={...v.job,poles:{...v.job.poles}}
  function foot(side:LifeSide){
    const {c,y,x,z}=last(v,side)
    const center=add(c,y,-sole.ankle)
    return shoe({center,frame:{x,y,z},angle:0,yaw:Math.atan2(z[0],z[2])*180/Math.PI,contact:center},false)
  }
  function hand(side:LifeSide){
    const p=(key:string)=>v.get(side+key),wrist=p('Wrist')
    const palms=sub(mix(p('Middle'),p('Ring')),wrist)
    const across=mul(sub(p('Pinky'),p('Index')),side==='left'?1:-1)
    const frame=basis(across,palms)
    const closed=clamp(1.07-1.97*dist(p('F33'),p('Middle')),.05,.91)
    const spec=swingHand(job.actor,side,closed)
    for(let k=0;k<4;k++){
      const tip=p('F'+(k+2)+'3'),root=p(['Index','Middle','Ring','Pinky'][k]!)
      const u=clamp(.93-1.96*dot(sub(tip,root),frame.y),.035,.98)
      spec.fingers[k]=swingHand(job.actor,side,u).fingers[k]!
    }
    return {...spec,wrist,basis:frame}
  }
  const grip=openArms(job.actor,hand('right'),hand('left'))
  function arm(side:LifeSide){
    const chain=v.limb(side,'Arm')
    const fit=connectArm(job,grip[side],chain.b)
    return {...fit,chain,v}
  }
  return {actor:{job,v,left:arm('left'),right:arm('right'),grip},feet:{left:foot('left'),right:foot('right')}}
}
export function dressDrawing(v:Stage){
  const {actor,feet}=dressPose(v)
  const portrait=character(v,{},true)
  const support=furniture(tools(v))
  const result=drawWorkingPose(actor,{feet,carryKey:false,portrait})
  return support.base+support.layers.map(p=>p.art).join('')+result.art
}
