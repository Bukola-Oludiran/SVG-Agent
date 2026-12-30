import {z} from 'zod'
import {direction,frames,gesture} from './score.mts'
import {transferPose,buildTransfer} from '../../../src/construction/handoff/controller.ts'
import {lifeDrawing} from '../../../src/construction/life/model.ts'
import {expose,type Print} from './scene.mts'
const n=z.number().finite()
export const recipe=z.object({
  format:z.literal('last-key/v1'),t:n.min(1).max(frames),pose:transferPose,
  print:z.object({
    shot:z.enum(['film','wide','hands']).default('film'),
    pass:lifeDrawing.shape.pass.default('color'),quality:lifeDrawing.shape.quality.default('detailed'),
    azimuth:n.min(-180).max(180).optional(),elevation:n.min(-75).max(75).optional(),plain:z.boolean().default(false)
  }).strict()
}).strict()
export function still(t:number,print:Print={}){
  if(!Number.isFinite(t)||t<1||t>frames)throw Error('Choose a frame from 1 through 240.')
  return recipe.parse({format:'last-key/v1',t,print,pose:{format:'life-handoff/v1',cue:gesture(t),
    oru:direction('oru',t,print.quality,print.pass),ama:direction('ama',t,print.quality,print.pass)}})
}
export function poseFrom(q:z.output<typeof recipe>){
  for(const a of [q.pose.oru,q.pose.ama]){
    a.quality=q.print.quality
    a.pass=q.print.pass
  }
  return {...buildTransfer(q.pose),t:q.t}
}
export function drawStill(input:unknown){
  const q=recipe.parse(input)
  return expose(poseFrom(q),q.print)
}
