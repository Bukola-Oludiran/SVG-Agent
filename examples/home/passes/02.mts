import type {Action} from '../block.mts'
import {anticipate,type Preparation} from '../../../src/motion/acting/anticipation.ts'
import {ramp} from '../../../src/motion/acting/score.ts'
export const name='Anticipation'
export function apply(rows:Action[],rule:Preparation){
 for(const d of rows){
    const f=d.time
    const move=(start:number,duration:number,travel:number,weight=1)=>
       anticipate({start,duration,travel,weight,frame:f,fps:24},rule)
    // Oru finds the bird just before it crosses the frame.
    const see=move(8,9,1,.82).aim
    d.e.gazeX+=(.21*see-.115)*(1-ramp(f,8,18))
    d.e.gazeY+=(.25*see-.52)*(1-ramp(f,9,19))
    const take=move(23,11,109,1.11)
    d.glove[1]+=take.counter
    d.e.pitch+=take.counter*.15
    d.e.gazeY-=.184*take.aim*(1-ramp(f,23,27))
    // She hesitates before lifting him. He draws back first, then bows.
    const gather=move(55,13,-134,.84)
    d.glove[0]+=gather.counter
    d.glove[1]+=.72*gather.counter
    d.shoulder[0]-=.79*gather.counter
    d.e.gazeY-=.148*gather.aim*(1-ramp(f,55,61))
    const bow=move(64,11,-41,.79)
    d.nod+=bow.counter
    d.chest+=1.45*bow.counter
    d.e.gazeX-=.059*bow.aim*(1-ramp(f,64,70))
 }
}
