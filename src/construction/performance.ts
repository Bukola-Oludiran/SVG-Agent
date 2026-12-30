/** Combine the six drawing lessons into one editable construction.
 * Each operation returns a normal plan. No recipe or runtime dependency
 * is needed to reopen a saved drawing. */
import {z} from 'zod'
import {type ConstructionPlan,constructionSchema} from './index'
import {placement} from './space'
import {expandRecipe,type StudyRecipe} from './recipe'
import {figureItem} from './pose'
import {forceSpec,forcePose,type ForceResult} from './force/pose'
import {beatSchema} from './dynamics'
import {performBeat} from './flight'
import {approachSchema,advancingPose} from './advance'
import {directDepth} from './depth-space'
import {actingSpec,performFace} from './acting'
import {castSpec,castMember} from './cast'
import {outlineSpec,shapeBody} from './silhouette'
import {accentSpec,refineCharacter} from './accent'
import {refitUniform} from './refit'
import {directScene,sceneOptions} from './scene'
import {fitConstruction} from './framing'
import {spotSchema} from './ink-policy'
import {weightSchema} from './line-weight'
import {weightPolicy} from './line-weight-policy'
import {touchSchema} from './touch'
import {touchPolicy,fineTouch} from './touch-policy'
import {shadowSpec,toneRule} from './shadow-rule'
import {tonePolicy} from './shadow-policy'

export const finishSpec=shadowSpec.extend({
  mode:z.enum(['line','form','cast','both']).default('both'),
  weight:z.number().finite().min(.2).max(5).optional(),
  weights:weightSchema.default(weightPolicy),
  touch:z.union([z.enum(['trained','light','off']),touchSchema]).optional(),
  handLines:spotSchema.shape.handLines.unwrap().default('scale'),
  key:spotSchema.shape.key.removeDefault().default([-.68,.98,.916]),
  recipe:toneRule.default(tonePolicy),
  tint:shadowSpec.shape.tint.unwrap().default('#342846'),
  protect:z.boolean().default(true),
}).strict().superRefine((v,ctx)=>{
  if(v.floor!==undefined&&(v.mode==='line'||v.mode==='form'||v.recipe.cast==='off'))
    ctx.addIssue({code:'custom',message:'The floor needs a cast shadow.'})
  if(v.mode==='cast'&&v.recipe.cast==='off')
    ctx.addIssue({code:'custom',message:'Choose a cast value for the cast study.'})
})
export type FinishRequest=z.input<typeof finishSpec>
export function finishDrawing(input:ConstructionPlan,request:FinishRequest={}):ConstructionPlan {
  const {mode,weights,handLines,key,weight,protect,touch,...tone}=finishSpec.parse(request)
  const balanced=weights.overlap===weightPolicy.overlap&&weights.fine===weightPolicy.fine
  const pressure=typeof touch==='object'?touch:touch==='light'?fineTouch:
     touch==='trained'||(touch===undefined&&balanced)?touchPolicy:undefined
  const {scaffold,guides,...plan}=input
  return {...plan,layers:['ink'],...(weight===undefined?{}:{weight}),
    spot:{pass:mode==='line'?'contour':'finish',line:'brush',features:'portrait',feather:'none',
      key,weights,handLines,protect,...(pressure?{touch:{...pressure}}:{}),...(plan.spot?.assign?{assign:plan.spot.assign}:{}),
      ...(mode==='line'?{}:{shadows:{...tone,mode}})}}
}

export const performanceSpec=z.object({
  actor:placement.id.optional(),
  design:castSpec.optional(),
  outline:outlineSpec.optional(),
  accent:accentSpec.optional(),
  action:beatSchema.optional(),
  force:forceSpec.optional(),
  depth:approachSchema.extend({pose:z.enum(['advance','keep']).default('advance')}).optional(),
  acting:actingSpec.optional(),
  scene:z.lazy(()=>sceneOptions().omit({actor:true})).optional(),
  fit:z.boolean().optional(),
  finish:finishSpec.optional(),
}).strict().superRefine((q,ctx)=>{
  const fail=(message:string)=>ctx.addIssue({code:'custom',message})
  if(!q.design&&!q.outline&&!q.accent&&!q.action&&!q.force&&!q.depth&&!q.acting&&!q.scene&&!q.fit&&!q.finish)
    fail('Choose an operation for this drawing.')
  if(q.force&&q.action)fail('Choose a single action or force study.')
  if((q.force||q.action)&&q.depth?.pose==='advance')fail('Use depth.pose "keep" to frame an action you already chose.')
  if(q.depth&&q.scene)fail('Choose one camera. Use depth for a leading form or scene for a partner.')
  if((q.scene||q.depth)&&q.fit)fail('Depth and scene already set the framing.')
})
export type PerformanceRequest=z.input<typeof performanceSpec>
export type PerformanceReport={
  request:z.output<typeof performanceSpec>
  actor?:string
  operations:string[]
  refit?:{updates:string[];preserved:string[]}
  view?:{kind:'depth'|'scene';selected:string;considered:number;alternatives:string[];gain?:number;interval?:number|null}
  checks:string[]
  force?:{error:number;support:ForceResult['support']}
}

export function performDrawing(input:ConstructionPlan|StudyRecipe,request:PerformanceRequest) {
  const spec=performanceSpec.parse(request)
  const start=expandRecipe(input)
  constructionSchema.parse(start)
  if(start.sheet)throw Error('Select a single view before using the drawing lessons.')
  let plan=start
  const {design,outline,accent,action,force,depth,acting,scene,finish}=spec
  const operations:string[]=[],checks:string[]=[]
  const report:PerformanceReport={request:spec,operations,checks}
  const full=outline||action||force||depth||scene||design?.frame||design?.template
  const bodyChange=outline||action||force||depth?.pose==='advance'||design?.frame||design?.template
  const candidates=plan.items.filter(q=>(q.type==='figure'||(!full&&q.type==='head'))&&(!spec.actor||spec.actor===q.id))
  if((full||design||accent||acting||spec.actor)&&candidates.length!==1)
    throw Error('Choose one '+(full?'figure':'head or figure')+' by actor id.')
  const id=report.actor=candidates.length===1?candidates[0]!.id:undefined
  const subject=()=>figureItem.parse(plan.items.find(q=>q.id===id))
  if(design){plan=castMember(plan,design,id);operations.push('design')}
  if(outline){plan=shapeBody(plan,outline,id);operations.push('outline')}
  if(accent){plan=refineCharacter(plan,accent,id);operations.push('accent')}
  if(action||depth?.pose==='advance'){
    // A new gesture replaces both shoulder coordinates. A raised-arm
    // study uses a different parameterisation which would take priority.
    const body=subject()
    delete body.leftArm.raise
    delete body.rightArm.raise
    const next=action?performBeat(body,action):advancingPose(body,approach(depth!))
    plan={...plan,items:plan.items.map(q=>q.id===id?next:q)}
    operations.push(action?'action':'advance')
  }
  if(force){
    const {figure,objects,support,error,view,checks:notes}=forcePose(subject(),force)
    if(objects.some(a=>plan.items.some(b=>b.id===a.id)))throw Error('The study prop id is already in use. Rename it or set force.prop to false.')
    plan={...plan,items:[...plan.items.map(q=>q.id===id?figure:q),...objects]}
    if(view&&!depth&&!scene)plan.camera={...plan.camera,...view}
    report.force={support,error}
    operations.push('force')
    checks.push(...notes)
  }
  if(acting){plan=performFace(plan,acting,id);operations.push('acting')}
  if(bodyChange&&id){
    const {plan:revised,...refit}=refitUniform(start,plan,id)
    plan=revised
    if(refit.preserved.length)checks.push('Check the fit of the edited parts '+refit.preserved.join(', ')+'.')
    if(refit.updates.length||refit.preserved.length){report.refit=refit;operations.push('refit')}
  }
  if(depth){
    const f=subject()
    if(f.mount)throw Error('Use a free figure for the depth camera.')
    const {best,alternatives,considered}=directDepth(f,approach(depth))
    plan={...plan,camera:best.view}
    report.view={kind:'depth',selected:best.id,considered,alternatives:alternatives.map(v=>v.id),gain:best.gain}
    if(plan.items.length>1)checks.push('The depth camera follows the body. Check props and loose clothes at the edges.')
    operations.push('depth')
  }else if(scene){
    const result=directScene(plan,{...scene,actor:id})
    plan=result.plan
    report.view={kind:'scene',selected:result.best.id,considered:result.ranked.length,interval:result.best.interval,
      alternatives:result.ranked.filter(v=>v.id!==result.best.id).slice(0,5).map(v=>v.id)}
    checks.push(...result.checks)
    operations.push('scene')
  }else if(spec.fit??!!bodyChange){
    plan=fitConstruction(plan)
    operations.push('fit')
  }
  if(finish){plan=finishDrawing(plan,finish);operations.push('finish')}
  constructionSchema.parse(plan)
  return {plan,report}
}
function approach({pose,...rest}:NonNullable<PerformanceReport['request']['depth']>){return rest}
