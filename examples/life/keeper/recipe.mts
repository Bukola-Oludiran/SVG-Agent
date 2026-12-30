/** A still is a frame number plus the same edit used by the movie.
 * A selected level can be exported on its own, in camera registration. */
import {z} from 'zod'
import type {Options} from './acting.mts'
import {act} from './scene.mts'
import {recipe as takeSpec,frames} from './timeline.mts'
import {levels,layers,type Level} from './scene.mts'
import {inspect} from './inspect.mts'
export const recipe=z.object({
  format:z.literal('six-keeper-frame/v1'),t:z.number().int().min(1).max(frames),
  edit:takeSpec.default(takeSpec.parse({})),
  quality:z.enum(['standard','detailed']).default('detailed'),
  pass:z.enum(['color','flat','lines','shadows','silhouette']).default('color'),
  plain:z.boolean().default(false),include:z.array(z.enum(levels)).min(1).max(levels.length)
    .refine(v=>new Set(v).size===v.length,'Specify each level once').default([...levels])
}).strict()
export type FrameRecipe=z.input<typeof recipe>
export const still=(t:number)=>recipe.parse({format:'six-keeper-frame/v1',t})
function settings(p:z.output<typeof recipe>):Options{
  return {edit:p.edit,pass:p.pass,quality:p.quality,plain:p.plain||p.pass!=='color'}
}
export function inspectStill(raw:unknown){
  const p=recipe.parse(raw)
  return inspect(act(p.t,settings(p)),true)
}
export function drawStill(raw:unknown){
  const p=recipe.parse(raw),wanted:Level[]=levels.filter(l=>p.include.includes(l))
  const scene=layers(p.t,settings(p),wanted)
  const metrics={...inspect(scene.scene),contact:scene.contact}
  if(!metrics.ok)throw Error('Check contacts before rendering. '+metrics.problems.join(', '))
  return {recipe:p,painted:wanted.filter(l=>scene.art[l].length>0),svg:scene.svg(wanted),metrics,triangles:scene.triangles}
}
