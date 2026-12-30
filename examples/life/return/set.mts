import {placement} from '../../../src/construction/travel/course.ts'
import {cue} from '../../../src/construction/winding/timing.ts'
import type {SetParts} from '../../../src/construction/contact/scenery.ts'
import {inspectPair,type InspectOptions} from '../../../src/construction/performance/inspect.ts'
import type {Player,Frame} from './score.mts'

export const portal=placement([-13.46,5.261,0],70)
export const rim=8.146
export const road=4.534
export const lip=.287
export const throat=6.621
export const iris=(t:number)=>cue(t,[1,throat],[94,throat],[101,6.068],[105,6.196],[115,5.188],
  [127,3.603],[137,3.409],[153,1.87],[163,.768],[167,.816],[172,.121],[240,.121])
export function stageAt(t:number):SetParts{
  const floor=([x,,z]:number[])=>({name:'last stone',top:0,depth:1.448,edge:Math.min(road-Math.abs(z!),x!+25,17-x!)})
  return {ceiling:0,floor,walls:[
    {name:'gate housing',kind:'arch',frame:portal,inner:throat,outer:rim,half:.617},
    {name:'moving iris',kind:'arch',frame:portal,inner:iris(t),outer:throat+.01,half:.242},
    ...[-1,1].map(sign=>({name:'parapet '+sign,kind:'box' as const,
      frame:placement([-4,lip/2,sign*(road-.124)],0),size:[42,lip,.248] as [number,number,number]}))]}
}
export const person=(p:Player)=>({...p,prints:[p.marks.left.print,p.marks.right.print]})
export function check(frame:Frame,options:Pick<InspectOptions,'exact'|'capture'>={}){
  const {key,load,t}=frame
  return inspectPair(person(frame.lead),person(frame.other),{set:stageAt(t),prop:{key,load},touch:frame.touch,...options})
}
