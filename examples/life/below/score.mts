import {z} from 'zod'
import {schedule,changes,dependencyPlan} from '../../../src/film/sequence.ts'
import chapter from './chapter.json' with {type:'json'}

export const {shots,range}=chapter
export const takeSchema=z.object({
  performance:z.literal('film').default('film'),
  answerDelay:z.number().int().min(0).max(12).default(0)
}).strict()
export type Take=z.input<typeof takeSchema>

const station=chapter.cues
const limit=896
const authored=schedule(station,{id:'answer',delay:0,end:limit})
export function sequence(input:Take){
  const take=takeSchema.parse(input)
  const cues=schedule(station,{id:'answer',delay:take.answerDelay,end:limit})
  return {take,cues}
}

export function exposure(t:number,input:Take){
  if(!Number.isInteger(t)||t<range.start||t>range.end)throw Error('Use a frame from 1 to '+range.end)
  const {take,cues}=sequence(input)
  const i=shots.findIndex(s=>s.first>t)
  const {first,part}=shots[i<0?shots.length-1:i-1]!
  const bounded=Math.max(authored.answer,Math.min(authored.settle,t-take.answerDelay))
  const action=t>=authored.answer&&t<=limit?bounded:t
  return {t,tick:t,take,part,local:t-first,action,cues}
}

export type Page=ReturnType<typeof exposure>
export type Performance=ReturnType<typeof sequence>
export type Edit=ReturnType<typeof direction>
const levels:Record<string,string[]>={listen:['Front'],knock:['Front','Crystal'],ripple:['Shadows','Crystal']}
const bindings=shots.flatMap(({first,part},i)=>{
  const keys=levels[part]
  const last=(shots[i+1]?.first??range.end+1)-1
  return keys?[{first,last,shot:part,keys}]:[]
})

export function direction(input:Take,answerDelay:number){
  const from=sequence(input)
  const to=sequence({...from.take,answerDelay})
  if(from.take.answerDelay===to.take.answerDelay)throw Error('The take is unchanged')
  const cues=changes(from.cues,to.cues)
  const window=(p:Performance)=>({first:p.cues.answer,last:p.cues.settle})
  const plan=dependencyPlan('answer',bindings,{original:window(from),revised:window(to),cues})
  return {...plan,from:from.take,to:to.take}
}
