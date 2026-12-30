import type {Charts,Action} from '../block.mts'
import {type Spacing,easingFraction,distanceFraction} from '../../../src/motion/acting/spacing.ts'
import {path} from '../../../src/motion/acting/score.ts'
export const name='Slow in and slow out'
export function prepare(c:Charts,rule:Spacing){
 c.speed=easingFraction(rule)
}
export function apply(rows:Action[],rule:Spacing,c:Charts){
 const entry=16,landing=24
 // The wings brake forward travel. Gravity still acts on the drop.
 const top=path(entry,c.flight,c.inease,c.flightBow)[1]
 for(const d of rows){
   if(d.f<=entry||d.f>=landing)continue
   const t=(d.f-entry)/(landing-entry)
   d.air[1]=top*(1-distanceFraction(t,rule,'collision'))
 }
}
