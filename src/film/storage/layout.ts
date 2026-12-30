/** Map known production files to construction jobs. Unknown files remain
 * exact copies. Recognition alone is never proof that a cel is reproducible. */
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {z} from 'zod'
import {request,numberFor,hashSchema,compactScenes,type Request} from './model.ts'
import {levels} from '../../../examples/life/return/scene.mts'
import {takeSchema} from '../../../examples/life/return/score.mts'
import type {inventory} from './files.ts'
import {levels as lamp} from '../../../examples/life/lantern/stage.mts'
import {takeSchema as lampTake,range as lantern,limit as lampLimit,clock} from '../../../examples/life/lantern/score.mts'
import {takeSchema as below,range as bird,exposure as glass} from '../../../examples/life/below/score.mts'
import {takeSchema as umbra,range as reel,exposure as page} from '../../../examples/life/umbra/score.mts'
import {takeSchema as farewell,range as film,limit as lengthOf,exposure} from '../../../examples/life/farewell/score.mts'
import {levels as station} from '../../../examples/life/station/scene.mts'
import {takeSchema as newTake,range} from '../../../examples/life/station/score.mts'
import {limit} from '../../../examples/life/station/drawing.mts'
import {levels as answer} from '../../../examples/life/answer/scene.mts'
import {levels as passage} from '../../../examples/life/passage/scene.mts'
import {levels as keeper} from '../../../examples/life/keeper/scene.mts'

export type Scene=Request['scene']|'files'
export type Candidate={job:Request;level:string;proof?:string;virtualBytes?:number}
export const cameraRecord=z.object({view:z.enum(['river','tower','close']),t:z.number().int().min(1).max(240),
  take:takeSchema,width:z.number().int().min(320).max(7680).multipleOf(32),pixel:z.number().int().nonnegative(),
  pass:z.literal('color'),quality:z.literal('detailed'),world:hashSchema,svg:hashSchema,rgba:hashSchema,
  celBytes:z.record(z.string(),z.number().int().min(1).max(64*1024*1024)).optional(),
  layers:z.record(z.string(),z.object({png:hashSchema.optional(),svg:hashSchema}))})
export const trainRecord=cameraRecord.extend({view:z.literal('main'),take:newTake,t:z.number().int().min(1).max(range.end),
  pass:z.enum(['lines','color','silhouette','flat']),part:z.string().min(1)})
  .refine(row=>row.pass===row.take.pass&&row.t<=limit(row.take),'Mismatched station take')
export const lampRecord=cameraRecord.extend({view:z.literal('lamp'),take:lampTake,t:z.number().int().min(1).max(lantern.end),
  tick:z.number().int().min(1).max(lantern.end),pass:z.enum(['lines','color','silhouette','flat']),part:z.string().min(1)})
  .refine(row=>row.pass===row.take.pass&&row.t<=lampLimit(row.take)&&row.tick===clock(row.t,row.take),'Mismatched lantern take')
export const signalRecord=cameraRecord.extend({view:z.literal('signal'),take:farewell,shared:hashSchema,
  t:z.number().int().min(1).max(film.end),tick:z.number().int().min(1).max(film.end),part:z.string().min(1)})
  .refine(row=>row.t<=lengthOf(row.take)&&row.tick===exposure(row.t,row.take).tick,'Mismatched farewell take')

export const shadowRecord=cameraRecord.extend({view:z.literal('shadow'),take:umbra,shared:hashSchema,
  t:z.number().int().min(1).max(reel.end),tick:z.number().int(),local:z.number().int(),part:z.string().min(1)})
  .refine(row=>{
    const shot=page(row.t,row.take)
    return row.tick===shot.tick&&row.local===shot.local&&row.part===shot.part
  },'Mismatched umbra take')

export const glassRecord=cameraRecord.extend({view:z.literal('glass'),take:below,shared:hashSchema,
  t:z.number().int().min(1).max(bird.end),tick:z.number().int(),local:z.number().int(),
  action:z.number().int(),part:z.string().min(1)})
  .refine(row=>{
    const shot=glass(row.t,row.take)
    return row.tick===shot.tick&&row.local===shot.local&&row.part===shot.part&&row.action===shot.action
  },'Mismatched below take')

const compactLayouts={
  below:{take:below,record:glassRecord,levels:lamp},
  umbra:{take:umbra,record:shadowRecord,levels:lamp},
  farewell:{take:farewell,record:signalRecord,levels:lamp},
  lantern:{take:lampTake,record:lampRecord,levels:lamp},
  station:{take:newTake,record:trainRecord,levels:station},
  return:{take:takeSchema,record:cameraRecord,levels},
}
function hasCamera(scene:Scene):scene is keyof typeof compactLayouts{
  return compactScenes.safeParse(scene).success
}

export function locate(scene:Scene,source:ReturnType<typeof inventory>,proof?:ReturnType<typeof inventory>,virtual=false){
  const rows=new Map<string,Candidate>()
  if(virtual&&!hasCamera(scene))throw Error('Virtual cels need compact camera records')
  if(scene==='files')return rows
  function json(file:string,dir=source){
    const info=dir.files.get(file)
    if(!info||info.bytes>1024*1024)throw Error('Missing or oversized production record '+file)
    return JSON.parse(readFileSync(join(dir.root,file),'utf8'))
  }
  if(hasCamera(scene)){
    const layout=compactLayouts[scene]
    const take=layout.take.parse(json('Take.json'))
    for(const file of source.files.keys()){
      const match=/^(river|tower|close|main|lamp|signal|shadow|glass)\/records\/(\d{4})\.json$/.exec(file)
      if(!match)continue
      const row=layout.record.parse(json(file))
      if(row.view!==match[1]||row.t!==Number(match[2])||JSON.stringify(take)!==JSON.stringify(row.take))
        throw Error('Inconsistent camera record '+file)
      if(!row.pixel&&!virtual)continue
      if(virtual&&(!row.celBytes||!row.pixel))throw Error('Use movie.py --compact to make virtual cels')
      const job=request.parse({scene,view:row.view,t:row.t,pixel:row.pixel,take})
      // A caller can supply the independent compact render from the SAME build
      // to avoid rendering a second time. Accept only exact full-record matches.
      const fromRender=proof?json(file,proof):undefined
      if(fromRender)delete fromRender.celBytes
      if(proof&&(source.root===proof.root||JSON.stringify(fromRender)!==JSON.stringify(json(file))))
        throw Error('Independent render does not match '+file)
      for(const level of layout.levels){
        const key=row.view+'/inputs/'+level+'.'+numberFor(row.t)+'.png'
        if(virtual){
          if(source.files.has(key))throw Error('Do not mix virtual cels and editable PNGs')
          const bytes=row.celBytes?.[level]
          if(!bytes)throw Error('Missing cel size '+key)
          rows.set(key,{job,level,proof:hashSchema.parse(row.layers[level]?.png),virtualBytes:bytes})
        }else if(source.files.has(key))rows.set(key,{job,level,proof:proof?hashSchema.parse(row.layers[level]?.png):undefined})
      }
    }
    if(!rows.size)throw Error('No recorded camera drawings. Try --virtual for a compact movie.')
    return rows
  }
  const known=new Set<string>({answer,passage,keeper}[scene])
  const groups=[{control:'Performance/',inputs:'OpenToonz/inputs/'},
    {control:'Second Take/Changes/',inputs:'Second Take/OpenToonz/inputs/'},
    {control:'',inputs:'OpenToonz/inputs/'}]
  for(const {control,inputs} of groups){
    if(!source.files.has(control+'Take.json')||!source.files.has(control+'Settings.json'))continue
    const take=json(control+'Take.json')
    const {pixel,rows:count}=z.object({pixel:z.number().int().nonnegative(),rows:z.number().int().positive()})
      .parse(json(control+'Settings.json'))
    for(const key of source.files.keys()){
      const cell=key.startsWith(inputs)&&/^([A-Za-z]+)\.(\d{4})\.png$/.exec(key.slice(inputs.length))
      const art=key.startsWith(control+'Vectors/')&&/^(\d{4})\.json\.gz$/.exec(key.slice(control.length+8))
      if((!cell&&!art)||(cell&&!known.has(cell[1]!)))continue
      const t=Number(cell?cell[2]:art&&art[1])
      if(t<1||t>count||cell&&!pixel)continue
      const job=request.parse({scene,view:'main',t,pixel:pixel||1920,take})
      rows.set(key,{job,level:cell?cell[1]!:'Vectors'})
    }
  }
  return rows
}
