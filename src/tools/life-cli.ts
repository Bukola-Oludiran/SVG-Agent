/** Rebuild a natural-pose study from a cue card, an action in the
 * public collection, or an exported recipe. Keep the answer key out
 * of the artist's path, including for the built-in examples. */
import {existsSync,mkdirSync,readFileSync,statSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Resvg} from '@resvg/resvg-js'
import {z} from 'zod'
import {defaultBuild,builds} from '../construction/life/company'
import {lifeDrawing,stage,type Aim,type LifeInput} from '../construction/life/model'
import {lifeBust} from '../construction/life/bust'
import {lifePortrait} from '../construction/life/portrait'
import {neckSurface} from '../construction/life/neck'
import {bindShape} from '../construction/life/bind'
import {shoulderPivot} from '../construction/life/shoulder'
import {dist} from '../construction/space'
import {lifeCues,links,sides,type LifeCues} from '../construction/life/cues'
import {lifeSvg,onPaper} from '../construction/life/drawing'
import {marks,marksSchema,overlay} from '../construction/life/overlay'
import {stations} from '../construction/life/section'
import {measured} from '../construction/life/guide'
import {card} from '../construction/life/volume'
import {editLifePose} from '../construction/life/adjust'
import {directLifePose} from '../construction/life/direct'
const root=fileURLToPath(new URL('../../examples/life/',import.meta.url))
const read=(path:string):unknown=>JSON.parse(readFileSync(path,'utf8'))
function asset<T>(name:string){return read(resolve(root,name+'.json')) as T}
type Preset=Partial<LifeInput>&{name:string,slot:number}
const actions=()=>asset<Record<string,Preset>>('actions')
const paths=z.string().min(1).refine(t=>t!=='true'&&t.trim().length>0,'Specify a file or folder.')
const numeric=z.coerce.number().finite()
const settings=z.object({
  out:paths,source:paths.optional(),cues:paths.optional(),pose:z.string().min(1).optional(),
  body:builds.optional(),compare:z.enum(['true','false']).optional(),
  view:numeric.int().min(1).max(7).optional(),azimuth:numeric.optional(),elevation:numeric.optional(),
  width:numeric.int().optional(),height:numeric.int().optional(),stroke:numeric.optional(),
  quality:lifeDrawing.shape.quality.removeDefault().optional(),mouth:numeric.optional(),blink:numeric.optional(),strength:numeric.optional(),
  neck:z.enum(['fitted','classic']).optional(),bust:z.enum(['true','false']).optional(),portrait:z.enum(['true','false']).optional(),
  shoulders:z.enum(['fitted','classic']).optional(),method:z.string().optional(),pass:z.string().optional(),expression:z.string().optional(),
  seat:z.string().optional(),prop:z.string().optional(),scarf:z.string().optional(),
  gaze:z.string().optional(),poles:z.string().optional(),move:z.string().optional(),direct:z.string().optional()
}).strict()
const file=(s:string)=>{
  const st=statSync(s)
  if(!st.isFile()||st.size>1024*1024)throw Error('Expected a JSON file up to 1 MiB.')
  return read(s)
}
export function listLife(){
  return Object.entries(actions()).map(([pose,{name,slot}],i)=>({number:i+1,pose,name,view:slot+1}))
}
function pick(id:string){
  const slug=(s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
  const s=slug(id)
  const row=listLife().find(x=>x.pose===id||''+x.number===id||slug(x.name)===s)
  if(!row)throw Error('Unknown pose. Use construct life list to find an ID, number or title.')
  const preset=actions()[row.pose]!
  const group=asset<{poses:string[],cameras:number[][]}>('transfer')
  const first=asset<{splits:{test:{cameras:number[][]}}}>('split')
  return {key:row.pose,preset,photos:group.poses.includes(row.pose)?group.cameras:first.splits.test.cameras}
}
export function lifeSource(arg:string,flags:Record<string,string>){
  const {out,source,cues,body,pose,view,compare,portrait,bust,gaze,poles,move,direct,...options}=settings.parse(flags)
  if(source&&(arg||cues||body||pose||view!==undefined))throw Error('Use a recipe by itself. It already contains the body, pose and camera.')
  if(cues&&(body||pose||view!==undefined))throw Error('A cue file already identifies a posed body. Choose a camera using angles.')
  if(view!==undefined&&(options.azimuth!==undefined||options.elevation!==undefined))throw Error('Use either a numbered view or camera angles.')
  const overrides={...options,...(gaze?{gaze:JSON.parse(gaze)}:{}),...(poles?{poles:JSON.parse(poles)}:{})}
  let input:Aim,id:string|undefined,index=-1
  if(source)input=lifeDrawing.parse({...lifeDrawing.parse(file(source)),...overrides})
  else{
    const actor=lifeDrawing.shape.actor.parse(arg)
    if(cues)input=lifeDrawing.parse({format:'life-drawing/v1',actor,pose:lifeCues.parse(file(cues)),...overrides})
    else{
      const {key,preset,photos}=pick(pose??(actor==='sena'?'callharvey3d_standingatattention':actor==='oru'?'run01':'tea-break'))
      const {slot,name,...action}=preset
      const [azimuth,elevation]=photos[view===undefined?slot:view-1]!
      id=(body??defaultBuild(actor))+'--'+key
      const data=asset<Record<string,LifeCues>>('inputs')[id]
      input=lifeDrawing.parse({format:'life-drawing/v1',actor,pose:data,pass:'color',azimuth,elevation,...action,...overrides})
      index=photos.findIndex(([a,e])=>a===input.azimuth&&e===input.elevation)
    }
  }
  if(direct&&move)throw Error('Use --direct or --move for one pass.')
  const directed=direct?directLifePose(input.pose,JSON.parse(direct)):undefined
  if(directed)input=lifeDrawing.parse({...input,pose:directed.pose})
  if(move)input=lifeDrawing.parse({...input,pose:editLifePose(input.pose,JSON.parse(move))})
  if(input.poles||move||directed)index=-1
  return {input,out,id,index,directed,compare:compare==='true',portrait:portrait==='true',bust:bust==='true'}
}
function report(input:Aim){
  const v=stage(input)
  const parts=Object.fromEntries(links.map(k=>{
    const q=v.limbs[k],edge=measured(v,k)
    return [k,{joint:q.b,anchor:q.c,residual:q.chain.residual,
      projectedEdges:stations.map(t=>[edge(1,t),edge(-1,t)])}]
  }))
  const shape=bindShape(input.pose)
  const pivots=Object.fromEntries(sides.map(s=>{
    const {collar,blade,joint}=shoulderPivot(input.pose,s)
    return [s,{collar,intermediate:blade,socket:joint,lengths:[dist(collar,blade),dist(blade,joint)]}]
  }))
  const shoulders={mode:input.shoulders,pivots,fitLimited:shape.limited}
  // Exact targets stay literal. Surface any missed contact even when the
  // caller bypassed the auto-limiter or replayed a resolved cue file.
  const unreached=links.flatMap(part=>{
    const residual=v.limbs[part].chain.residual
    return residual>1e-5?[{part,residual,percentOfHeight:residual*100/7.4}]:[]
  })
  const n=neckSurface(v)
  const neck=input.neck==='classic'?{mode:input.neck}:{mode:input.neck,
    source:n.authored?'authored':'inferred',fitLimited:n.rest.limited,chain:n.chain,
    lengths:n.lengths,restLengths:n.bindLengths,jawPivot:n.hinge,skinLandmarks:n.landmarks,
    note:'The chain ends at the skull base. The jaw pivot is a midline rig control. Skin landmarks are surface guides.'}
  return {shoulders,neck,unreached,camera:{projection:'orthographic',azimuth:input.azimuth,elevation:input.elevation,
    zoom:v.zoom,center:v.center},actor:input.actor,method:input.method,
    head:{model:'life-head-v1',quality:input.quality,pass:input.pass},
    units:'One standing height is 7.4 rig units. Projected edges use 100 drawing units per rig unit before framing.',
    card:card(input.pose),proportions:v.measure,parts,manualPoles:input.poles??null}
}
export function lifeCommand(arg:string,flags:Record<string,string>){
  if(arg==='list'){
    if(Object.keys(flags).length)throw Error('Use construct life list by itself.')
    return listLife()
  }
  const {input,out,id,index,directed,compare,portrait,bust}=lifeSource(arg,flags)
  const folder=resolve(out)
  if(existsSync(folder))throw Error('Choose a new folder for --out.')
  const files:Record<string,string|Uint8Array>={}
  const data=(record:unknown)=>JSON.stringify(record,null,2)+'\n'
  const svg=lifeSvg(input)
  if(/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Invalid life drawing.')
  files['source.json']=data(input)
  if(directed)files['moves.json']=data(directed.moves)
  files['pose.json']=data(input.pose)
  files['drawing.svg']=svg
  files['drawing.png']=new Resvg(svg,{background:'#fffcf6',font:{loadSystemFonts:false}}).render().asPng()
  files['construction.svg']=lifeSvg({...input,pass:'structure'})
  if(input.shoulders==='fitted')files['form.svg']=input.pass==='form'?svg:lifeSvg({...input,pass:'form'})
  if(bust){
    const frame=lifeBust(input)
    if(/NaN|Infinity|undefined|<image|<filter/.test(frame.svg))throw Error('Invalid bust drawing.')
    files['bust.svg']=frame.svg
    files['bust.png']=new Resvg(frame.svg,{background:'#fffcf6',font:{loadSystemFonts:false}}).render().asPng()
    files['bust.json']=data(frame.info)
  }
  if(portrait){
    // Keep the original ink proof when no pass is named. A requested
    // colour proof uses the same model as the full-size colour drawing.
    const color=flags.pass==='color'
    const plate=stage({...input,quality:'detailed',pass:color?'color':'ink',
      stroke:color?input.stroke:Math.max(.48,input.stroke*.67)})
    const detail=lifePortrait(plate)
    const drawing=lifeSvg(plate.job,detail)
    if(/NaN|Infinity|undefined|<image|<filter/.test(drawing))throw Error('Invalid portrait drawing.')
    files['portrait.svg']=drawing
    files['portrait.png']=new Resvg(drawing,{background:'#fffcf6',font:{loadSystemFonts:false}}).render().asPng()
    const {center,origin,height,mount,rotation}=detail.seat
    files['portrait.json']=data({mode:input.neck,pass:plate.job.pass,quality:'detailed',center,origin,height,mount,rotation,sharedDepth:detail.hasNeck,
      counts:detail.report.counts,warnings:detail.warnings})
  }
  const scores:Record<string,{edge:number,joint:number}>={}
  if(compare){
    for(const method of ['prior','basic','trained'] as const)files[method+'.svg']=lifeSvg({...input,method})
    // Target observations are opened only after all drawings exist.
    if(id&&index>=0){
      const ref=marksSchema.parse(asset<Record<string,unknown>>('measurements')[id])
      for(const method of ['prior','basic','trained'] as const){
        const v=stage({...input,method})
        const observations=links.map(k=>marks(v,ref,index,k))
        const error=(ns:number[])=>ns.reduce((u,w)=>u+w,0)/(ns.length*7.4)
        scores[method]={edge:error(observations.flatMap(m=>m.compare.map(r=>r.distance))),
          joint:error(observations.map(m=>m.joint))}
        const layer=onPaper(v,overlay(v,ref,index))
        const draw=files[method+'.svg'] as string
        const i=draw.indexOf('<g ')
        files[method+'-reference.svg']=draw.slice(0,i)+'<g opacity=".22">'+draw.slice(i,-6)+'</g>'+layer+'</svg>'
      }
    }
  }
  const details=report(input)
  files['report.json']=data({...details,reachLimited:directed?.limited??[],id:id??null,measuredView:index<0?null:index+1,
    scoreUnits:'Mean distance as percent of standing height. Scores require --compare, a catalog pose, a measured view and unedited targets.',
    scores})
  mkdirSync(resolve(folder,'..'),{recursive:true})
  mkdirSync(folder)
  for(const [name,bytes] of Object.entries(files))writeFileSync(resolve(folder,name),bytes,{flag:'wx'})
  return {folder,files:Object.keys(files),id:id??null,method:input.method,reachLimited:directed?.limited??[],unreached:details.unreached,scores}
}
