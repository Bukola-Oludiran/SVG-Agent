import {z} from 'zod'
import {hex} from '../illustration/art'
/** Separate angles from pigment. The same three decisions work with
 * different key directions and paper colours. */
export const toneRule=z.object({
  turn:z.enum(['edge','slight','round','wide']),
  plane:z.enum(['single','mist','quiet','deep','strong']),
  cast:z.enum(['off','soft','clear','dark','dense'])
}).strict()
export type ToneRule=z.infer<typeof toneRule>
export const priorTone:ToneRule={turn:'edge',plane:'single',cast:'off'}
export const shadowSpec=z.object({
   mode:z.enum(['form','cast','both']).default('both'),
   recipe:toneRule,
   simplify:z.boolean().default(true),
   floor:z.union([z.literal('auto'),z.number().finite()]).optional(),
   tint:hex.optional(),
   amount:z.number().finite().min(0).max(1.7).default(1)
}).strict()
export type Shade=z.infer<typeof shadowSpec>
export const angles={edge:[.012,.012],slight:[.231,-.081],round:[.386,.038],wide:[.517,.099]} as const
export const planes={single:[.255,.255],mist:[.087,.184],quiet:[.138,.24],deep:[.181,.314],strong:[.24,.405]} as const
export const drops={off:0,soft:.212,clear:.312,dark:.419,dense:.569}
export const casts=(s?:Shade)=>!!(s&&s.mode!=='form'&&s.recipe.cast!=='off'&&s.amount>0)
export const guard=(id:string)=>/(?:^|-)(?:globe|sclera|eyeball|teeth|catch|shine|eye-white|enamel)(?:-|$)/.test(id)
