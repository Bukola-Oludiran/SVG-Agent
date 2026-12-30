/** Random-access station drawings. A pose is always solved before a
 * layer is hidden or a drawing pass is chosen. */
import {z} from 'zod'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {stationEnd} from '../../examples/life/station/leap.mts'
import {act,takeSchema} from '../../examples/life/station/score.mts'
import {draw,levels} from '../../examples/life/station/scene.mts'
import {check,station} from '../../examples/life/station/check.mts'
import {single} from '../../examples/life/station/inspect.mts'
import {limit} from '../../examples/life/station/drawing.mts'
import {revolution} from '../../examples/life/station/turn.mts'
import {shot} from '../../examples/life/station/camera.mts'
import {plan} from '../../examples/life/station/exchange.mts'
import {raster,validate} from '../../examples/life/return/drawing.mts'
import {owners} from '../construction/performance/custody'
import {stage} from '../film/storage/files'

const required=z.enum(levels)
export const stationPage=z.object({
  t:z.number().int().min(1),take:takeSchema,
  include:z.array(required).min(1).refine(k=>new Set(k).size===k.length).optional()
}).strict().refine(p=>p.t<=limit(p.take),'Drawing outside the selected performance')
  .refine(p=>p.take.pass==='color'||p.take.performance!=='film','Use turn or exchange for construction passes')
type Job=z.infer<typeof stationPage>
export function inspect(job:Job){
  const {t,take}=job
  if(take.performance==='turn'){
    const {p,support,slip,yaw,spacing}=revolution(t)
    const {ok,notes,hits,arms}=single(p)
    return {ok:ok&&support>0&&slip<1e-6,t,part:'turn',yaw,support,slip,spacing,notes,hits,arms}
  }
  const part=take.performance==='film'?shot(t)[1]:'exchange'
  if(t>stationEnd)return {ok:true,t,part,scope:'scenery only'}
  const f=act(t,take),r=check(f)
  const early=t>=98&&t<102?single(f.sena,station(t)):undefined
  const load=f.load
  return {...r,ok:r.ok&&(early?.ok??true),t,part,load,holder:f.holder,owners:owners(plan(take.releaseDelay)),
    arrival:f.pip.contact===undefined?undefined:{gap:f.pip.contact,load:f.passenger.load,points:f.pip.toes},
    entrance:early&&{hits:early.hits,notes:early.notes}}
}

export async function stationCommand(arg:string,flags:Record<string,string>){
  const names=['take','source','frame','release-delay','arrival-delay','out','pass','width','layers','check','json']
  for(const key of Object.keys(flags))if(!names.includes(key))throw Error('Unknown station option --'+key)
  function read(file:string){return JSON.parse(readFileSync(resolve(file),'utf8'))}
  const src=stationPage.parse(flags.source?read(flags.source):{t:1,take:{}})
  const take=flags.take?takeSchema.parse(read(flags.take)):src.take
  const job=stationPage.parse({
    t:Number(flags.frame??src.t),include:flags.layers?.split(',')??src.include,take:{
      performance:arg||take.performance,pass:flags.pass??take.pass,
      releaseDelay:Number(flags['release-delay']??take.releaseDelay),arrivalDelay:Number(flags['arrival-delay']??take.arrivalDelay)
    }})
  if(z.enum(['true','false']).parse(flags.check??'false')==='true'){
    if(flags.out)throw Error('Omit --out to run a check')
    return inspect(job)
  }
  if(!flags.out)throw Error('Use --out with a new folder or choose --check')
  const folder=resolve(flags.out)
  const width=z.coerce.number().int().min(320).max(7680).multipleOf(16).parse(flags.width??1920)
  const {t,take:settings}=job
  const metrics=inspect(job)
  const json=(q:unknown)=>JSON.stringify(q,null,2)+'\n'
  const files=['frame.svg','frame.png','Take.json','source.json','contacts.json']
  const result={folder,t,part:metrics.part,take:settings,width,quality:'detailed',ok:metrics.ok,files,
    cast:[] as {who:string,triangles:number,density:number}[]}
  mkdirSync(dirname(folder),{recursive:true})
  await stage(folder,[],width*width*3,0,async root=>{
    const scene=draw(t,settings)
    const svg=scene.image(job.include?levels.filter(k=>job.include!.includes(k)):levels)
    validate(svg)
    result.cast=scene.cast
    const png=raster(svg,width).asPng()
    const items=[svg,png,json(settings),json(job),json(metrics)]
    files.forEach((p,i)=>writeFileSync(join(root!,p),items[i]!,{flag:'wx'}))
  })
  return result
}
