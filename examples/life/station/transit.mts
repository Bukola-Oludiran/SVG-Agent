/** Connect successive meshes for the period where the two players
 * can reach the brass. The bow and shaft roles stay fixed even when
 * the support pressure reverses. */
import {travel} from '../../../src/construction/handoff/geometry.ts'
import {pointAt,within} from '../../../src/construction/performance/actions.ts'
import {exposedKey} from '../../../src/construction/winding/spring.ts'
import {assembly} from '../../../src/construction/contact/solids.ts'
import {armTransit,sleeves,type IntervalEnd} from '../../../src/construction/performance/motion.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {costume} from '../../../src/construction/winding/tailor.ts'
import {type Frame,act} from './score.mts'
import {type Player} from './company.mts'
function sleeve(p:Player,key?:Frame['key']){
  const {actor,dress,portrait}=p
  const hands=workingHands(actor,0,false,true,'sena').sections
  // The sweep keeps one consistent order for its mesh pairs. Once
  // Oru's hand is free, her wrist frame no longer locates the brass.
  // Bring the shared world key into her space even after detachment.
  if(key)hands.key=travel(exposedKey(0,'sena'),pointAt(within(key,p.place))).surfaces
  const lower=costume(actor.v,dress.feet,dress.flutter,dress.stream)
  return sleeves(assembly(actor.v,portrait,lower,hands),p)
}
export function ends(f:Frame):IntervalEnd{
  return {pair:[sleeve(f.oru,f.key),sleeve(f.t<51?f.ama:f.sena)],touch:f.touch}
}
export function interval(first=197,last=306,delay=0,tick?:(t:number,problems:string[])=>void){
  const frames=(t:number)=>ends(act(t,{releaseDelay:delay}))
  let a=frames(first),count=0,min=Infinity
  const faults:{t:number,unresolved:string[]}[]=[]
  for(let t=first+1;t<=last;t++){
    const b=frames(t)
    const {traces,planeGaps,unresolved}=armTransit(a,b)
    count+=traces.length
    if(planeGaps)min=Math.min(min,...planeGaps)
    if(unresolved.length)faults.push({t,unresolved})
    tick?.(t,unresolved)
    a=b
  }
  return {first,last,count,min:Number.isFinite(min)?min:undefined,faults}
}
