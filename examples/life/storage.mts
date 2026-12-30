/** Procedural sources for the existing full-colour, detailed film levels.
 * Only built-in scene names are accepted. A catalog cannot supply executable code. */
import {gzipSync} from 'node:zlib'
import {Resvg} from '@resvg/resvg-js'
import {z} from 'zod'
import {cel} from './passage/cel.mts'
import {doc} from './wind/ink.mts'
import {drawing} from './return/drawing.mts'
import {levels} from './return/scene.mts'
import {takeSchema} from './return/score.mts'
import {request,type Request} from '../../src/film/storage/model.ts'

export type Batch={job:Request;levels:string[];recordWidth?:number}
export type Bytes=Record<string,Buffer>
async function plane({scene,view,t,take}:Request){
  if(view!=='main')throw Error('Expected the main view')
  const options={quality:'detailed',pass:'color'} as const
  switch(scene){
    case 'answer':{
      const {takeSpec}=await import('./answer/timeline.mts')
      return (await import('./answer/scene.mts')).layers(t,{...options,edit:takeSpec.parse(take)})
    }
    case 'passage':{
      const {takeSpec}=await import('./passage/timeline.mts')
      return (await import('./passage/scene.mts')).layers(t,{...options,edit:takeSpec.parse(take)})
    }
    case 'keeper':{
      const {recipe}=await import('./keeper/timeline.mts')
      return (await import('./keeper/scene.mts')).layers(t,{...options,edit:recipe.parse(take)})
    }
    default:throw Error('Unknown performance')
  }
}
async function pairedScene({scene,view,t,take}:Request){
  if(scene==='below'){
    if(view!=='glass')throw Error('Use the glass view for below')
    const {drawing}=await import('./below/drawing.mts')
    const {takeSchema}=await import('./below/score.mts')
    return drawing(t,takeSchema.parse(take))
  }
  if(scene==='umbra'){
    if(view!=='shadow')throw Error('Use the shadow view for umbra')
    const {drawing}=await import('./umbra/drawing.mts')
    const {takeSchema}=await import('./umbra/score.mts')
    return drawing(t,takeSchema.parse(take))
  }
  if(scene==='farewell'){
    if(view!=='signal')throw Error('Use the signal view for farewell')
    const {drawing}=await import('./farewell/drawing.mts')
    const {takeSchema}=await import('./farewell/score.mts')
    return drawing(t,takeSchema.parse(take))
  }
  if(view!=='lamp')throw Error('Use the lamp view for lantern')
  const {drawing}=await import('./lantern/drawing.mts')
  const {takeSchema}=await import('./lantern/score.mts')
  return drawing(t,takeSchema.parse(take))
}

export async function rebuild(batch:Batch):Promise<Bytes>{
  const job=request.parse(batch.job)
  const {view,t,pixel,take}=job
  const result:Bytes=Object.create(null)
  if(job.scene==='lantern'||job.scene==='farewell'||job.scene==='umbra'||job.scene==='below'){
    const {levels}=await import('./lantern/stage.mts')
    const scene=await pairedScene(job)
    if(batch.recordWidth!==undefined){
      const w=z.number().int().min(320).max(7680).multipleOf(32).parse(batch.recordWidth)
      const {record}=scene.render(w,pixel,(k,bytes)=>{result[k]=bytes})
      result.Record=Buffer.from(JSON.stringify(record)+'\n')
    }else for(const key of batch.levels)result[key]=scene.png(z.enum(levels).parse(key),pixel)
  }else if(job.scene==='station'){
    if(view!=='main')throw Error('Use the main camera for the station')
    const {drawing}=await import('./station/drawing.mts')
    const {levels}=await import('./station/scene.mts')
    const {takeSchema}=await import('./station/score.mts')
    const scene=drawing(t,takeSchema.parse(take))
    if(batch.recordWidth!==undefined){
      const w=z.number().int().min(320).max(7680).multipleOf(32).parse(batch.recordWidth)
      const {record}=scene.render(w,pixel,(k,bytes)=>{result[k]=bytes})
      result.Record=Buffer.from(JSON.stringify(record)+'\n')
    }else for(const key of batch.levels)result[key]=scene.png(z.enum(levels).parse(key),pixel)
  }else if(job.scene==='return'){
    if(view==='main'||view==='lamp'||view==='signal'||view==='shadow'||view==='glass')throw Error('Choose a camera')
    const scene=drawing(t,takeSchema.parse(take),view)
    if(batch.recordWidth!==undefined){
      const w=z.number().int().min(320).max(7680).multipleOf(32).parse(batch.recordWidth)
      const {record}=scene.render(w,pixel,(k,bytes)=>{result[k]=bytes})
      result.Record=Buffer.from(JSON.stringify(record)+'\n')
    }else for(const key of batch.levels)result[key]=scene.png(z.enum(levels).parse(key),pixel)
  }else{
    const {defs,art}=await plane(job)
    for(const key of batch.levels){
      if(key==='Vectors'){
        result[key]=gzipSync(JSON.stringify({defs,art}),{level:2})
        continue
      }
      if(!Object.hasOwn(art,key))throw Error('Unknown drawing level '+key)
      const svg=doc(defs+(art as Record<string,string>)[key])
      result[key]=cel(new Resvg(svg,{fitTo:{mode:'width',value:pixel},font:{loadSystemFonts:false}}).render())
    }
  }
  return result
}
