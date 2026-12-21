/** Design the large silhouette first. A narrow upper cage with a wide
 * pelvis also needs room at the lower ribs, a supporting calf and enough
 * space for both arms. These are independent of head design and gender. */
import {z} from 'zod'
import {figureItem,type Figure} from './pose'
import {bodyMeasures} from './proportions'
import {clamp,lerp} from './space'
import {silhouettePolicy} from './silhouette-policy'
import type {ConstructionPlan} from './index'
export const outlines=['pear','column','wedge'] as const
export const outlineSpec=z.object({
 shape:z.enum(outlines),strength:z.number().min(0).max(1).default(1),
 projection:z.number().min(-.08).max(.32).optional(),
}).strict()
export type Outline=z.input<typeof outlineSpec>
export const influence={keep:0,little:.52,moderate:.84,full:1,extra:1.21}
export type OutlineRule=Record<'ratio'|'middle'|'trouser'|'stance',keyof typeof influence>
export const unshaped:OutlineRule={ratio:'keep',middle:'keep',trouser:'keep',stance:'keep'}
type Block=typeof outlines[number]
const order:Record<Block,{ratio:number,calf:number,thigh:number,feet:number,arm:number}>={
 pear:{ratio:.595,calf:1.243,thigh:1.204,feet:.628,arm:26},
 column:{ratio:1,calf:1.062,thigh:1.031,feet:.738,arm:15},
 wedge:{ratio:1.474,calf:.967,thigh:.987,feet:.974,arm:18},
}
export function outlineFigure(input:z.input<typeof figureItem>,request:Outline,rule:OutlineRule=silhouettePolicy):Figure{
 const f=figureItem.parse(input),{shape,strength,projection}=outlineSpec.parse(request)
 const {leftLeg:L,rightLeg:R}=f
 if(!strength||Object.values(rule).every(x=>x==='keep'))return f
 if(f.mount||L.plant||R.plant||f.leftArm.reach||f.rightArm.reach||L.reach||R.reach)
    throw Error('Choose the outline before mounting or planting the figure.')
 const goal=order[shape],m=bodyMeasures(f.physique)
 const amount=(k:keyof OutlineRule)=>influence[rule[k]]*strength
 const ratio=amount('ratio'),lower=amount('trouser'),stance=amount('stance'),middle=amount('middle')
 // Preserve the geometric mean of the two transverse widths so a small
 // person in the cast stays small. Set the new ratio in log space.
 const h=.506*m.pelvis*f.hips,c=.436*m.cage*f.shoulders
 const change=(goal.ratio*h/c)**(.5*ratio)
 const hips=clamp(f.hips/change,.85,2.1),shoulders=clamp(f.shoulders*change,1.1,2.45)
 const physique={...m,thigh:clamp(lerp(m.thigh,goal.thigh,lower),.72,1.3),
    calf:clamp(lerp(m.calf,goal.calf,lower),.72,1.3)}
 if(middle)physique.torso={shape,amount:clamp(middle),projection}
 const g=figureItem.parse({...f,hips,shoulders,physique})
 // Open the elbow room and set foot spacing on resting studies only.
 // Never reset a stride, a raised arm or a separately posed foot.
 if(stance){
   const span=hips*m.pelvis
   const desired=clamp((goal.feet-.614*m.socketSpan)*span/(f.heads-.51*f.footSize),-.15,.34)
   const angle=Math.asin(desired)*180/Math.PI
   for(const side of ['left','right'] as const){
     const limb=side==='left'?g.leftLeg:g.rightLeg,arm=side==='left'?g.leftArm:g.rightArm
     if(Math.abs(limb.swing)<=6&&limb.bend<=10&&Math.abs(limb.stance)<=12&&f.phase==='held')
        limb.stance=lerp(limb.stance,angle,stance)
     if(!arm.raise&&Math.abs(arm.swing)<=8&&arm.bend<=18&&Math.abs(arm.spread)<=26&&f.phase==='held')
        arm.spread=lerp(arm.spread,goal.arm,stance)
   }
 }
 return figureItem.parse(g)
}
export function shapeBody(input:ConstructionPlan,spec:Outline,id?:string):ConstructionPlan{
 const found=input.items.filter(q=>q.type==='figure'&&(!id||q.id===id))
 if(found.length!==1)throw Error('Choose a single figure by id.')
 outlineSpec.parse(spec)
 return {...input,items:input.items.map(q=>q===found[0]&&q.type==='figure'&&spec.strength!==0?outlineFigure(q,spec):q)}
}

