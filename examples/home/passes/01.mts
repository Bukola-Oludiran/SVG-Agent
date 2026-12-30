import type {Action} from '../block.mts'
import {loadResponse,type LoadRule} from '../../../src/motion/acting/load.ts'
export const name='Squash and stretch'
export function apply(rows:Action[],rule:LoadRule){
 for(const d of rows){
   const pad=loadResponse({frame:d.time,contact:24,fps:24,load:1,speed:1,compliance:.115},rule)
   d.compress=pad.height
   // A soft pad widens on the fixed seam in film.mts. The metal shell
   // instead settles over a pair of two-link legs with fixed lengths.
   d.knee+=Math.max(-3.18,108*pad.amount)
   d.glove[1]+=94*pad.amount
 }
}
