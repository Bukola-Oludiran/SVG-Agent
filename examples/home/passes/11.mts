import type {Action} from '../block.mts'
import type {SolidRule} from '../../../src/motion/acting/solid.ts'
import {chart,type Key} from '../../../src/motion/acting/score.ts'
export const name='Solid drawing'
export function apply(rows:Action[],rule:SolidRule){
 const turn:Key[]=[[0,28],[12,19],[21,9],[27,24],[35,14],[46,16],[59,20],[74,33],[82,32],[98,16],[104,18]]
 const feather:Key[]=[[0,-1],[13,.5],[21,5],[24,8],[28,4.6],[36,-.5],[46,1],[51,-1],[68,2],[78,4],[85,3],[96,-2],[104,-1]]
 for(const d of rows){
    d.sections=rule
    d.depth=-chart(d.time,turn,.92)
    d.volume=3.6+d.roll-.14*d.nod
    d.swivel=-d.depth*.87
    d.fan=chart(d.time,feather,.85)
    // She keeps him in focus as he enters the near field.
    d.e.fixation=chart(d.time,[[0,4.2],[14,3.2],[24,2.61],[55,2.15],[69,1.59],[87,1.88],[95,2.1],[104,2.12]],.89)
 }
}
