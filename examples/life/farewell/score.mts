/** A Song for Six • Chapter X. Both studies run on the film clock. */
import {z} from 'zod'

import chapter from './chapter.json' with {type:'json'}
export const {range,pause,shots}=chapter
export function part(t:number){
  const next=shots.findIndex(s=>s.first>t)
  return shots[next<0?shots.length-1:next-1]!.part
}
export const direction=z.enum(['doubt','concern'])
export const takeSchema=z.object({
  performance:z.enum(['film','silent']).default('film'),
  direction:direction.default('concern'),
}).strict()
export type Take=z.input<typeof takeSchema>
export type Direction=z.output<typeof direction>
export function limit(take:Take){
  return take.performance==='silent'?pause.last-pause.first+1:range.end
}

export function exposure(t:number,input:Take){
  const take=takeSchema.parse(input)
  if(!Number.isInteger(t)||t<1||t>limit(take))throw Error('Frame outside the selected take')
  const tick=take.performance==='silent'?t+pause.first-1:t
  return {t,tick,take}
}
