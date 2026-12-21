/** Editable adult mannequin designs. The books supply construction
 * principles. These dimensions are drawing choices, not population
 * measurements. Mixing any of the individual controls is intentional. */
import {z} from 'zod'
const factor=z.number().finite().min(.72).max(1.3).optional()
export const physiqueSchema=z.object({
   template:z.enum(['neutral','female','male']).default('neutral'),
   shoulders:factor,neck:factor,
   torso:z.object({shape:z.enum(['pear','column','wedge']),
      amount:z.number().min(0).max(1).optional(),
      projection:z.number().min(-.08).max(.32).optional()}).strict().optional(),
   cage:factor,lowerRibs:factor,chestDepth:factor,
   pelvis:factor,pelvicHeight:factor,pelvicDepth:factor,inlet:factor,
   sacrum:factor,socketSpan:factor,
   pubicArch:z.number().finite().min(50).max(116).optional(),
   waist:factor,seat:factor,upperArm:factor,forearm:factor,thigh:factor,calf:factor,
   pectoral:z.number().finite().min(.2).max(1.8).optional(),
   breast:z.number().finite().min(0).max(.298).optional(),
   breastSpread:z.number().finite().min(.295).max(.594).optional(),
   breastLevel:z.number().finite().min(.65).max(.849).optional(),
}).strict()
export type Physique=z.input<typeof physiqueSchema>
type Fields=z.output<typeof physiqueSchema>
export type Measures=Required<Omit<Fields,'torso'>>&Pick<Fields,'torso'>
const neutral:Measures={template:'neutral',shoulders:1,neck:1,cage:1,lowerRibs:1,chestDepth:1,
   pelvis:1,pelvicHeight:1,pelvicDepth:1,inlet:1,pubicArch:82,sacrum:1,socketSpan:1,
   waist:1,seat:1,upperArm:1,forearm:1,thigh:1,calf:1,
   pectoral:1,breast:0,breastSpread:.436,breastLevel:.743}
const adult:Record<Measures['template'],Measures>={
   neutral,
   female:{...neutral,template:'female',shoulders:.935,neck:.93,cage:.934,lowerRibs:.928,chestDepth:.935,
      pelvis:1.09,pelvicHeight:.918,pelvicDepth:.988,inlet:1.074,pubicArch:96,sacrum:1.06,socketSpan:.985,
      waist:.889,seat:1.125,upperArm:.907,forearm:.928,thigh:1.041,calf:.958,
      pectoral:.81,breast:.156,breastSpread:.436,breastLevel:.738},
   male:{...neutral,template:'male',shoulders:1.084,neck:1.095,cage:1.066,lowerRibs:1.044,chestDepth:1.061,
      pelvis:.963,pelvicHeight:1.081,pelvicDepth:1.04,inlet:.94,pubicArch:69,sacrum:.936,socketSpan:1,
      waist:1.115,seat:.974,upperArm:1.103,forearm:1.063,thigh:1,calf:1.033,pectoral:1.277},
}
/** Preserve authored shoulder and hip controls as the underlying
 * frame. The values here are independent multiplicative adjustments.
 * Angles are degrees. Breast projection uses head heights. */
export function bodyMeasures(style:Physique={}):Measures{
   const checked=physiqueSchema.parse(style)
   return {...adult[checked.template],...Object.fromEntries(Object.entries(checked).filter(([,v])=>v!==undefined))}
}
