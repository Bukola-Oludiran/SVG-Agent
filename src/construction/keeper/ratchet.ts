/** A clock face whose last tooth cannot pass the pawl until a load
 * arrives at the end of the minute hand. One phase drives the arbor,
 * face, spring and the contact surface. Time is one-based. */
import {cue} from '../winding/timing'
import {ease} from '../winding/spring'
import {handPoint} from './leviathan'

export const blows=[330,365,761] as const
export const clear=779
export const stroke=72
export function keeperTime(t:number){
  if(!Number.isFinite(t))throw Error('Use a finite exposure')
  const warp=cue(t,[1,0],[330,0],[334,.285],[336,.244],[343,-.057],[349,0],[365,0],[370,.502],[371,.413],[379,-.082],[386,0],
    [761,0],[766,.236],[770,.271],[776,.695],[779,1],[783,1.046],[788,.982],[796,1])
  const latch=ease(t,760,768)
  const tick=Math.max(0,Math.floor((t-clear)/30))
  const f=t-clear-30*tick
  const sec=t>clear?tick+ease(f,24,30):0
  const minute=-6+6*warp,hour=179.5+.5*warp
  const spark=handPoint(minute,stroke)
  const pin=handPoint(minute,stroke,23.5)
  const tail=handPoint(minute,-22.7)
  return {warp,latch,minute,hour,sec,locked:t<clear,spark,pin,tail}
}
/** The tip mounts on its own ray. Fit the bird or arm to this mark,
 * never translate both the constraint and its measured drawing. */
export function approach(t:number,land:number,leave:number,before:number,after:number){
  if(!(before<land&&land<=leave&&leave<after))throw Error('Order approach, support and recovery')
  return ease(t,before,land)-ease(t,leave,after)
}
export const visits=[{in:316,land:330,leave:334,out:348},{in:350,land:365,leave:370,out:384},{in:743,land:761,leave:766,out:783}]
