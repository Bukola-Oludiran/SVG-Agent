/** Isolate a head at the center of its drawing box. A camera rotates
 * around the local axes. No shear or corrective screen-space scale. */
import { z } from 'zod'
import {constructionSchema,type ConstructionPlan,prepareDrawing} from './index'
import {expandRecipe} from './recipe'
import {headSurface,faceStyle} from './head'
import {oralModel} from './oral'
import {earModel} from './auricle'
import {assessSections,assessEar} from './profile-check'
import {X,Y,Z,dot,sub,type V} from './space'
import type {MeshRecord} from './surface-ink'
export const headViews=['front','left-profile','right-profile','three-quarter','above','below','rear'] as const
const angles:Record<typeof headViews[number], [number,number]>={
 front:[0,0],'left-profile':[90,0],'right-profile':[-90,0],
 'three-quarter':[-36,8],above:[-34,20],below:[32,-16],rear:[180,0]
}
const degree=z.number().finite().min(-180).max(180)
export const headStudySchema=z.object({
  actor:z.string().min(1).max(32).optional(),
  view:z.enum(headViews).default('three-quarter'),
  yaw:degree.optional(),pitch:degree.min(-87).max(87).optional(),roll:degree.default(0),
  bare:z.boolean().default(true),volumes:z.boolean().default(true),
  span:z.number().finite().min(.12).max(5).optional(),
}).strict()
export type HeadStudy=z.input<typeof headStudySchema>
export function studyHead(input:unknown,request:HeadStudy={}):ConstructionPlan {
 const cfg=headStudySchema.parse(request)
 const plan=constructionSchema.parse(expandRecipe(input))
 const actors=plan.items.filter(q=>q.type==='figure'||q.type==='head')
 if(actors.length>1&&!cfg.actor)throw Error('Name the actor for a head study. Choose '+actors.map(q=>q.id).join(', ')+'.')
 const item=cfg.actor?actors.find(q=>q.id===cfg.actor):actors[0]
 if(!item)throw Error('Choose a head or a figure for this study.')
 const face=item.type==='head'?faceStyle.strip().parse(item):{...item.face,color:item.color}
 if(face.lookAt&&!Array.isArray(face.lookAt)){
   // Freeze a target that lives on another item into local head space.
   const [owner,pin]=face.lookAt.pin.split('/')
   const planWithHead=item.type==='figure'&&item.finish==='masses'
     ?{...plan,items:plan.items.map(q=>q!==item?q:{...item,finish:'figure'})}:plan
   const {board}=prepareDrawing(planWithHead,[])
   const base=board.attachments.get(item.id)?.get(item.type==='figure'?'head-base':'base')
   const target=board.attachments.get(owner!)?.get(pin!)
   if(!base||!target)throw Error('Cannot resolve the gaze target of '+item.id+'.')
   const delta=sub(target.point(face.lookAt.offset),base.at)
   face.lookAt=[X,Y,Z].map(axis=>dot(delta,base.vector(axis))/(base.scale*base.scale)) as V
 }
 const [yaw,pitch]=angles[cfg.view]
 const camera={projection:'orthographic' as const,azimuth:cfg.yaw??yaw,elevation:cfg.pitch??pitch,roll:cfg.roll,
    target:[0,cfg.bare?0:-.125,-.052] as V,span:cfg.span??(cfg.bare?1.32:1.99)}
 const {medium,weight,size,paper,ink,accent}=plan
 return {items:[{type:'head',id:item.id,...face,planes:cfg.volumes?face.planes??{}:undefined,
    hair:cfg.bare?'none':face.hair,bust:!cfg.bare}],camera,medium,weight,size,paper,ink,accent,layers:['ink'],
    spot:{pass:'contour',line:'brush',features:'portrait'}}
}
/** Inspect the actual full-resolution geometry of one isolated volume study.
 * Ears have independent rails and are excluded from the width of the skull. */
export function checkHeadProfile(input:unknown,actor?:string,steps=400){
 const study=studyHead(input,{actor})
 const meshes:MeshRecord[]=[]
 const {plan}=prepareDrawing(study,undefined,undefined,m=>meshes.push(m))
 const item=plan.items[0]!
 if(item.type!=='head'||!item.planes)throw Error('No volume head found.')
 const f=headSurface(item).planes!
 const head=assessSections(f,meshes,steps,oralModel(f,item))
 const ears=item.planes.earForm==='cup'?{
   left:assessEar(earModel(f,item.planes,1),meshes),
   right:assessEar(earModel(f,item.planes,-1),meshes)
 }:undefined
 return {actor:item.id,head,ears}
}
