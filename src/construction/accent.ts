/** Make a small, intentional variant of a head already designed.
 * These two treatments are options from the studio, not rules about
 * how a person of a particular age or disposition must look. */
import {z} from 'zod'
import {faceStyle,headItem,type FaceStyle} from './head'
import {clamp} from './space'
import {accentPolicy} from './accent-policy'
import type {ConstructionPlan} from './index'
export const accents=['angular','mature'] as const
export const accentSpec=z.object({
  accent:z.enum(accents),amount:z.number().min(0).max(1).default(1),
}).strict()
export type Accent=z.input<typeof accentSpec>
export const changes={none:0,hint:.5,clear:.85,strong:1.12,large:1.46}
export type AccentRule=Record<'bone'|'arches'|'profile'|'folds',keyof typeof changes>
export const keepFeatures:AccentRule={bone:'none',arches:'none',profile:'none',folds:'none'}
export function accentFace(input:z.input<typeof faceStyle>,spec:Accent,rule:AccentRule=accentPolicy):FaceStyle{
 const s=faceStyle.parse(input),p=s.planes
 if(!p)throw Error('Design the base face with planes first.')
 const {accent,amount}=accentSpec.parse(spec)
 if(!amount||Object.values(rule).every(v=>v==='none'))return s
 const sharp=accent==='angular',q=p.character,b=p.widths
 const w=amount*changes[rule.bone],a=amount*changes[rule.arches]
 const d=amount*changes[rule.profile],f=amount*changes[rule.folds]
 const signed=(x:number)=>clamp(x,-1,1)
 // Give the chin and the turn of the jaw distinct amounts of travel.
 // A variant of a custom silhouette uses those same moving stations.
 if(b){
   b.angle=clamp(b.angle+w*(sharp?.031:.039),.294,.873)
   b.chin=clamp(b.chin+w*(sharp?-.009:.051),.136,.715)
   b.ramus=clamp(b.ramus+w*(sharp?-.003:.019),.393,.92)
 }else{
   p.jawTurn=clamp(p.jawTurn+w*(sharp?.05:.065),.75,1.25)
   p.chinWidth=clamp(p.chinWidth+w*(sharp?-.037:.164),.68,1.39)
 }
 p.chinRound=clamp(p.chinRound+w*(sharp?-.367:.534),0,1.4)
 p.jawSweep=clamp(p.jawSweep+w*(sharp?-.287:.33),-.75,1.36)
 if(sharp){
    p.tipLift=clamp(p.tipLift-.016*d,-.013,.03)
    p.chinLead=clamp(p.chinLead+.014*d,-.064,.064)
    p.eyeRise=clamp(p.eyeRise+.017*a,-.025,.025)
 }
 p.character={
   browArch:signed((q?.browArch??0)+(sharp?.886*a:0)),browWeight:q?.browWeight??1,
   browRest:q?.browRest??0,hairline:q?.hairline??0,
   underChin:clamp((q?.underChin??0)+(sharp?0:.793*f)),
   lowerLid:clamp((q?.lowerLid??0)+(sharp?0:.912*f)),
 }
 return faceStyle.parse(s)
}
export function refineCharacter(plan:ConstructionPlan,spec:Accent,id?:string):ConstructionPlan{
 const actors=plan.items.filter(a=>(a.type==='head'||a.type==='figure')&&(!id||id===a.id))
 if(actors.length!==1)throw Error('Choose a single head or figure by id.')
 return {...plan,items:plan.items.map(o=>{
   if(o!==actors[0])return o
   if(o.type==='figure'){
      const {color,...face}=accentFace({...o.face,color:o.color},spec)
      return {...o,face}
   }
   if(o.type!=='head')return o
   const {type,id,at,rotate,scale,mount,neck,bust,...face}=headItem.parse(o)
   return {...o,...accentFace(face,spec)}
 })}
}
