import type {ConstructionPlan} from '../../../src/construction'
import {dress} from '../../../src/construction/uniform'
import {player,headDress,type Player} from './players.mts'
import {shot} from './render.mts'
export {dress}
export function costume(id:Player,azimuth=-26,dressed=true):ConstructionPlan{
 const f=player(id,dressed)
 const plan=shot(f,azimuth,0,.729,1.27)
 if(dressed)plan.items.push(...headDress(f,false),...dress(f))
 return plan
}
