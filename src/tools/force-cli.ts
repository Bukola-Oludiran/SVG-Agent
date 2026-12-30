/** Rebuildable practice sheets for a single actor. The projected
 * costume studies and editable volume plan deliberately stay separate. */
import {z} from 'zod'
import {mkdirSync,writeFileSync,existsSync,readFileSync,statSync} from 'node:fs'
import {resolve} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {type ConstructionPlan,performDrawing} from '../construction'
import {figureItem} from '../construction/pose'
import {measureMPFB} from '../construction/force/segments'
import {forceSpec,type ForceSpec} from '../construction/force/pose'
import {benchMotion,timing,listenMotion} from '../construction/force/timing'
import {studyView,type StudyView} from '../construction/force/view'
import {passes} from '../construction/force/pen'
import {drawForce} from '../construction/force/drawing'
import {forceFlow,turnAccents} from '../construction/force/flow'
import {forceRule} from '../construction/force/policy'
import {shapeClauses} from '../construction/force/shape'
import {vec,num} from '../construction/space'

const options=z.object({
  out:z.string().min(1).refine(v=>v!=='true','Specify --out NEW_FOLDER.'),
  actor:z.string().optional(),quality:z.enum(['standard','detailed']).optional(),
  'mpfb-rig':z.string().min(1).refine(v=>v!=='true','Specify --mpfb-rig rig.default.json.').optional(),
  beat:forceSpec.innerType().shape.beat.optional(),
  path:forceSpec.innerType().shape.path.optional(),
  side:z.enum(['left','right']).optional(),
  travel:z.coerce.number().finite().min(0).max(1).optional(),
  sequence:z.enum(['bench','listen']).optional(),
  frame:z.coerce.number().int().min(0).max(timing.frames-1).optional(),
  azimuth:z.coerce.number().min(12).max(84).optional(),
  elevation:z.coerce.number().min(-4).max(24).optional(),
  material:z.enum(['soft','canvas','leather']).optional(),
  shape:z.enum(['even','trained']).default('trained'),
  pip:z.enum(['true','false']).optional(),
}).strict()
const keys=<T extends object>(source:T)=>z.enum(Object.keys(source) as [Extract<keyof T,string>,...Extract<keyof T,string>[]])
const shape=z.object({
  shin:keys(shapeClauses.shin),forearm:keys(shapeClauses.forearm),share:keys(shapeClauses.share),
  time:keys(shapeClauses.time),offset:keys(shapeClauses.offset),
}).strict()
const pip=z.object({
  phase:num.optional(),open:num.optional(),lift:num.optional(),nod:num.optional(),at:vec.optional(),
}).strict()
const studySchema=z.object({
  azimuth:options.shape.azimuth,elevation:options.shape.elevation,pass:z.enum(passes).optional(),
  quality:options.shape.quality,material:options.shape.material,shape:z.union([z.literal('even'),shape]).optional(),
  weight:num.min(.55).max(1.85).optional(),face:z.enum(['oru','ama','neutral']).optional(),
  actionGuide:z.boolean().optional(),expression:z.enum(['watch','listen','ease']).optional(),
  glance:z.tuple([num,num]).optional(),blink:num.optional(),smile:num.optional(),surprise:num.optional(),pip:z.union([z.boolean(),pip]).optional(),
}).strict()
export const forceSource=z.object({
  format:z.literal('force-study/v1'),actor:figureItem,request:forceSpec,view:studySchema,
  frame:z.number().int().min(0).max(timing.frames-1).optional(),
}).strict()
export function forceReplay(raw:Record<string,string>){
  const {source,out,quality}=z.object({source:z.string().min(1),out:options.shape.out,quality:options.shape.quality}).strict().parse(raw)
  const info=statSync(source)
  if(!info.isFile()||info.size>1048576)throw Error('Choose a study source up to 1 MiB.')
  const input=forceSource.parse(JSON.parse(readFileSync(source,'utf8')))
  const {actor,request,view,frame}=input
  return exportSheet({items:[actor],medium:'digital',layers:['ink']},actor,request,quality?{...view,quality}:view,out,frame)
}
export function forceCommand(plan:ConstructionPlan,raw:Record<string,string>){
  const f=options.parse(raw)
  if(f.frame!==undefined&&(f.beat||f.travel!==undefined))throw Error('Set a frame or a beat, not both.')
  const candidates=plan.items.filter(q=>q.type==='figure'&&(!f.actor||q.id===f.actor))
  if(candidates.length!==1)throw Error('Choose one figure with --actor.')
  let src=figureItem.parse(candidates[0])
  const reference=f['mpfb-rig']
  if(reference){
    const info=statSync(reference)
    if(!info.isFile()||info.size>1048576)throw Error('Choose an MPFB rig JSON up to 1 MiB.')
    const segments=measureMPFB(JSON.parse(readFileSync(reference,'utf8')))
    src=figureItem.parse({...src,segments})
    plan={...plan,items:plan.items.map(item=>item===candidates[0]?src:item)}
  }
  if(f.sequence&&f.frame===undefined)throw Error('Choose a frame in the sequence.')
  const clock=f.sequence==='listen'?listenMotion:benchMotion
  const cue=f.frame===undefined?undefined:clock(src,{side:f.side,path:f.path})(f.frame)
  const request=forceSpec.parse(cue?.request??{beat:f.beat??'lean',path:f.path,side:f.side,travel:f.travel})
  if(f.pip==='true'&&cue?.view.pip===false)throw Error('The listening study needs a free hand.')
  const view:StudyView={...cue?.view,quality:f.quality,material:f.material,azimuth:f.azimuth,elevation:f.elevation,
    shape:f.shape==='even'?'even':forceRule,pip:f.pip==='false'?false:cue?.view.pip??f.pip==='true'}
  return exportSheet(plan,src,request,view,f.out,cue?.frame)
}
function exportSheet(plan:ConstructionPlan,src:z.output<typeof figureItem>,request:ForceSpec,view:StudyView,out:string,frame?:number){
  if(view.pip&&(!['lean','touch','push','sit'].includes(request.beat)||request.freeHand==='drop'))
    throw Error('Choose an open palm for Pip.')
  const folder=resolve(out)
  if(existsSync(folder))throw Error('Choose a new folder for the practice sheet.')
  const sample=studyView(src,request,view)
  const flow=forceFlow(sample.pose,request.path,sample.s.rhythm?.leg)
  const {report,plan:posed}=performDrawing(plan,{actor:src.id,force:request,fit:false})
  // A native carrier has no knowledge of the illustrator's Pip or costume.
  posed.camera={...posed.camera,projection:'orthographic',target:sample.cam.view.target,
    azimuth:sample.azimuth,elevation:sample.elevation,span:880*src.scale/sample.zoom,shift:[0,0],roll:0}
  const rule=view.shape??forceRule
  const same=rule!=='even'&&Object.entries(forceRule).every(([k,v])=>rule[k as keyof typeof forceRule]===v)
  const coefficientSet=rule==='even'?'even':same?'trained':'custom'
  const js=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files:Record<string,string|Uint8Array>={
    'plan.json':js(posed),
    'source.json':js(forceSource.parse({format:'force-study/v1',actor:src,request,view,frame})),
    'report.json':js({...report,path:flow.route,turns:turnAccents(flow.turns.map(sample.space.point)),
      coefficientSet,frame,
      note:'The vertical support check uses the body only. The quick drawings use a study costume. The native plan retains the supplied outfit. Pip is an illustration overlay.'}),
  }
  for(const pass of passes){
    const svg=drawForce(src,request,{...view,pass})
    files[pass+'.svg']=svg
    files[pass+'.png']=new Resvg(svg,{fitTo:{mode:'width',value:990},background:'white'}).render().asPng()
  }
  mkdirSync(folder,{recursive:true})
  for(const [name,data] of Object.entries(files))writeFileSync(resolve(folder,name),data,{flag:'wx'})
  return {folder,files:Object.keys(files),actor:src.id,path:flow.route,beat:request.beat,checks:report.checks,support:report.force?.support}
}
