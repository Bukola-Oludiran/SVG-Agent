import {type V,O,sub} from '../space'
import {type LifeInput} from '../life/model'
import {neckChain,turnNeck} from '../life/neck'
import {basisAngles} from '../life/neck-turn'
import {frame,mapBasis} from '../life/surface'
import {apply,reverse,spin} from '../handoff/geometry'
import {type Stance,fitStance} from '../winding/step'

/** Aim the skull in set space without cancelling the chain under it.
 * Write an ordinary local neck turn. Preserve the rib and foot frames. */
export function stand(job:LifeInput,pose:Omit<Stance,'neck'>,head:V){
  const stance=fitStance(job,{...pose,neck:O})
  const card=stance.job.pose,p=card.points
  const base=frame(sub(p.leftEye!,p.rightEye!),sub(p.top!,p.head!))
  const {chest}=neckChain(card),dest=spin(head)
  const neck=basisAngles(mapBasis(v=>reverse(chest,apply(dest,reverse(base,apply(chest,v))))))
  turnNeck(card,neck)
  return {...stance,neck}
}
