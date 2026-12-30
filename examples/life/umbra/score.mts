/** The exposure is independent of its finish. The study uses film time. */
import {z} from 'zod'
import chapter from './chapter.json' with {type:'json'}
export const {range,study,shots}=chapter
export const takeSchema=z.object({performance:z.literal('film').default('film')}).strict()
export type Take=z.input<typeof takeSchema>
export const finish=z.enum(['lines','flat','color'])
export type Finish=z.output<typeof finish>
export type Page=ReturnType<typeof exposure>

export function exposure(t:number,input:Take){
  if(!Number.isInteger(t)||t<range.start||t>range.end)throw Error('Use a film frame between 1 and '+range.end)
  const take=takeSchema.parse(input)
  const after=shots.findIndex(s=>s.first>t)
  const {part,first}=shots[after<0?shots.length-1:after-1]!
  return {t,tick:t,take,part,local:t-first}
}
