import type {Action} from '../block.mts'
import {plan,inbetween,flutter,type Division} from '../../../src/motion/acting/drawing-order.ts'
export const name='Straight ahead and pose to pose'
export function apply(rows:Action[],rule:Division){
 const beat=plan({
    keys:[[0,4],[24,26.08],[30,28.27]],
    extremes:[[2,6],[8,12],[14,18],[20,24]],
    breakdowns:[[6,10.42],[10,13.52],[12,16.37],[16,20.21],[19,23.65],[23,25.54],[27,27.74]],
 },rule)
 const fold=plan({
    keys:[[0,0],[23,0],[30,1]],
    extremes:[[28,.811]],
    breakdowns:[[24,.056],[26,.53],[29,.945]],
 },rule)
 const breeze=flutter(rows.length,24,1109,rule)
 for(const d of rows){
    if(d.f<=30){
       d.spread=inbetween(d.time,beat)
       d.flightPhase=inbetween(d.time,fold)
    }else d.spread=-1
    // The wrist has already folded by the time the resting drawing appears.
    if(d.time>=29&&d.time<35)d.wing=inbetween(d.time,[[29,0],[31,2],[32,3.6],[34,2],[35,1.167]])
    d.wind=breeze[d.f]!*19
 }
}
