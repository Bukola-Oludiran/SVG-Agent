/** Editable still recipe. The two ungripped actors and one prop carry
 * the whole event. Always reconstruct the fingers before solving arms. */
import {z} from 'zod'
import {lifeDrawing} from '../life/model'
import {support} from './load'
import {connectArm} from './reach'
const n=z.number().finite(),progress=n.min(0).max(1)
const position=z.tuple([n,n,n])
export const handCue=z.object({
  center:position,turn:position,share:progress,closure:progress,release:progress,relax:progress.optional(),
  giveOffset:position,takeOffset:position,giveTurn:position.optional(),takeTurn:position.optional()
}).strict()
export const transferPose=z.object({
  format:z.literal('life-handoff/v1'),cue:handCue,oru:lifeDrawing,ama:lifeDrawing,
  givePole:position.optional(),takePole:position.optional()
}).strict()
export type TransferPose=z.input<typeof transferPose>
export function buildTransfer(input:TransferPose){
  const q=transferPose.parse(input)
  const {oru:a,ama:b,cue}=q
  if(a.azimuth!==b.azimuth||a.elevation!==b.elevation||a.quality!==b.quality||a.pass!==b.pass)
    throw Error('Use the same camera and print settings for both actors.')
  if(a.neck!=='fitted'||b.neck!=='fitted'||a.shoulders!=='fitted'||b.shoulders!=='fitted')
    throw Error('Use fitted necks and shoulders for the transfer.')
  const model=support(cue)
  const oru=connectArm(a,model.give,q.givePole)
  const ama=connectArm(b,model.take,q.takePole)
  return {model,oru,ama,cue}
}
