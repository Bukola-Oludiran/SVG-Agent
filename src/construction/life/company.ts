/** A player owns a face, equipment, a hand scale and a movement range.
 * The build is a default for taking measurements from a pose library.
 * An explicit build or a supplied pose always wins. */
import {z} from 'zod'
import raw from './sena.json' with {type:'json'}
import {headItem} from '../head'
import {latheItem} from '../lathe'
import {patchItem} from '../sections'
import {solidItem,strokeItem} from '../drafting'

export const actors=z.enum(['oru','ama','sena'])
export const builds=z.enum(['oru','ama','compact','tall'])
export type PlayerId=z.infer<typeof actors>
export type Build=z.infer<typeof builds>
const angle=z.number().finite(),vec=z.tuple([angle,angle,angle]),finger=z.tuple([angle,angle,angle,angle])
const positive=z.number().finite().positive()
const hex=/^#[0-9a-f]{6}( #[0-9a-f]{6})?$/i
export const equipment=z.discriminatedUnion('type',[headItem,latheItem,solidItem,strokeItem,patchItem])
export const playerFile=z.object({
  format:z.literal('life-character/v1'),id:actors,name:z.string().min(1),role:z.string().min(1),
  build:builds,hand:positive.min(.5).max(1.4),
  grip:z.object({size:positive,wrist:vec,angles:vec,thumb:finger,index:finger,middle:finger}).strict(),
  motion:z.object({gazeLead:positive.int(),look:positive.max(90),nod:positive.max(60),bank:positive.max(45),
    stride:positive,reach:positive,offer:positive.int(),earSwing:positive.max(35)}).strict(),
  uniform:z.object({waist:positive,skirt:positive,tails:positive,board:positive,boot:positive.min(1.24).max(1.9),buttonRadius:positive,
    buttons:z.array(z.tuple([positive,positive])).min(1)}).strict(),
  colours:z.record(z.string(),z.array(z.string().regex(hex)).length(5)),
  portrait:z.array(equipment).min(1)
}).strict().superRefine((p,c)=>{
  if(p.grip.size!==p.hand)c.addIssue({code:'custom',path:['grip','size'],message:'Refit the bow to this glove size.'})
  const ids=new Set<string>()
  p.portrait.forEach((s,i)=>{
    if(ids.has(s.id)||(i===0?s.type!=='head'||s.id!==p.id:s.type==='head'||s.mount?.item!==p.id))
      c.addIssue({code:'custom',path:['portrait',i],message:'Start with one named head. Mount unique equipment on that head.'})
    ids.add(s.id)
  })
})
export const captain=playerFile.parse(raw)
export function defaultBuild(who:PlayerId):Build{return who==='sena'?captain.build:who}
export function handSize(who:PlayerId){return who==='sena'?captain.hand:who==='oru'?.798:.875}
