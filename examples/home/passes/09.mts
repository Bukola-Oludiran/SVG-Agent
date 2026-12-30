import type {Action} from '../block.mts'
import {exposureMap,type Timing} from '../../../src/motion/acting/timing.ts'
import {chart,type Key} from '../../../src/motion/acting/score.ts'
export const name='Timing'
export const cues={
 frames:105,fps:24,keys:[0,8,20,22,24,26,29,38,42,46,54,59,64,69,74,78,82,87,95,104],
 fast:[[5,30],[35,49],[50,55],[63,74],[83,95]] as [number,number][],waits:[59,100]
}
export function apply(rows:Action[],rule:Timing){
 const clock=exposureMap(cues,rule)
 const blink:Key[]=[[0,0],[23,0],[24,.19],[25,.81],[26,1],[27,1],[28,.59],[29,.23],[31,0],
   [65,0],[68,.115],[70,.54],[72,1],[86,1],[88,.94],[89,.73],[91,.23],[94,0],[104,0]]
 return clock.map((t,f)=>{
   // Spend two poses on either side of the hesitation. Without this
   // breakdown the head jumps four steps on the first live frame.
   const lead:Record<number,number>={55:56,56:58,58:60,59:61,63:62}
   const source=rule.pause==='read'?lead[t]??t:t
   const d=structuredClone(rows[source]!)
   d.time=t
   d.f=f
   d.e.shut=chart(t,blink,.66)
   return d
 })
}
