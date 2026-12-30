import type {Action} from '../block.mts'
import {ramp} from '../../../src/motion/acting/score.ts'
import {push,type Push} from '../../../src/motion/acting/emphasis.ts'
export const name='Exaggeration'
export function apply(rows:Action[],rule:Push){
 for(const d of rows){
   const f=d.time,e=d.e
   const accent=(a:number,duration:number)=>push(1,a,duration/24,rule)-1
   const listen=accent(.82*(1-ramp(f,16,26))+.95*ramp(f,27,34)*(1-ramp(f,46,51)),13)
   const lift=accent(ramp(f,47,51)*(1-ramp(f,51,57)),6)
   const sing=accent(Math.min(1,d.bill/12),5)
   const answer=accent(ramp(f,82,95)*(1-ramp(f,95,104)),12)
   // Hold back her answer as long as possible. Push the thought in the
   // brows and lower lip. Save the broad open smile for the release.
   e.nearBrow=Math.min(.965,e.nearBrow+.67*listen+.61*lift)
   e.farBrow=Math.min(.954,e.farBrow+.29*listen+.52*lift)
   e.smile=Math.max(-.96,Math.min(.985,e.smile-.58*listen+.22*answer))
   e.mouth=Math.min(.62,e.mouth+.31*lift+.46*answer)
   e.raise=Math.min(.92,e.raise+.44*lift+.19*listen+.19*answer)
   e.roll-=lift*5.9+answer*3.5
   e.lift-=lift*13
   d.bill*=1+sing
   d.nod+=sing*6.7
   d.crest+=sing*6.3
   d.tail+=sing*6
 }
}
