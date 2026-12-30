/** An independent swept test for arms and key between exposed rows. */
import {armTransit,sleeves,type IntervalEnd} from '../../../src/construction/performance/motion.ts'
import {sweep} from '../../../src/construction/contact/rules.ts'
import {costume} from '../../../src/construction/winding/tailor.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {assembly} from '../../../src/construction/contact/solids.ts'
import {act,type Take,type Frame,type Player} from './score.mts'
export function prepare(f:Frame):IntervalEnd{
  function one(p:Player){
    const {actor,dress,portrait}=p
    const lower=costume(actor.v,dress.feet,dress.flutter,dress.stream)
    const {sections}=workingHands(actor,0,p.lead,true,f.other.who)
    return sleeves(assembly(actor.v,portrait,lower,sections),p)
  }
  return {pair:[one(f.lead),one(f.other)],touch:f.touch}
}
export function* guard(edit:Take={},from=1,to=240,subdivisions=2){
  let prior:IntervalEnd|undefined,at=from
  for(const t of sweep(from,to,subdivisions)){
    const now=prepare(act(t,edit))
    if(prior)yield {from:at,t,...armTransit(prior,now)}
    prior=now
    at=t
  }
}
