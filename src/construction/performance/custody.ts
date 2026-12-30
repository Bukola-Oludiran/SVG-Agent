/** BodyPlan and compileSeries use zero-based frames. Drawing numbers
 * start at one. Finger contact overlaps, ownership changes exactly once. */
import type {BodyPlan} from '../../characters/body'
import type {Character} from '../handoff/hand'
import {exchange,holds,type ExchangePlan} from './actions'

export type Ownership=Pick<BodyPlan['props'][number],'target'|'owners'>

export function owners(x:ExchangePlan,start=1):Ownership{
  exchange(x,start)
  if(!Number.isSafeInteger(start)||!Number.isSafeInteger(x.transfer)||start>x.meet)
    throw Error('Start before contact. Transfer on an exposed row.')
  return {target:x.prop,owners:[
    {frame:0,actor:x.give.actor,socket:holds[x.give.grip].side},
    {frame:x.transfer-start,actor:x.take.actor,socket:holds[x.take.grip].side}
  ]}
}
export function bind(plan:Ownership,cue:Omit<ExchangePlan,'give'|'take'>,start=1):ExchangePlan{
  const {target,owners:marks}=plan
  if(!Array.isArray(marks)||marks.length!==2||target!==cue.prop||marks[0]?.frame!==0||
     marks[1]?.frame!==cue.transfer-start||!((marks[0].socket==='left'&&marks[1].socket==='right')||(marks[0].socket==='right'&&marks[1].socket==='left')))
    throw Error('Use opposite key grips at the scheduled row')
  function player(actor:string):Character{
    if(actor==='ama'||actor==='oru'||actor==='sena')return actor
    throw Error('Unknown actor in handoff')
  }
  const giver=player(marks[0].actor),recipient=player(marks[1].actor)
  const x:ExchangePlan=marks[0].socket==='left'?
    {...cue,give:{actor:giver,grip:'shaft'},take:{actor:recipient,grip:'bow'}}:
    {...cue,give:{actor:giver,grip:'bow'},take:{actor:recipient,grip:'shaft'}}
  owners(x,start)
  return x
}
/** A right hand that has fully taken the bow can drive the chase.
 * Both bodies receive the same carrier. Keep the exchange solver while
 * a second hand still bears weight or is in the withdrawal arc. */
export function runner(x:ExchangePlan,t:number){
  const q=exchange(x,t)
  if(q.state!=='carry'||q.incoming.grip!=='bow')throw Error('Keep both hand paths until the shaft is clear')
  return {carrier:q.incoming.actor}
}
