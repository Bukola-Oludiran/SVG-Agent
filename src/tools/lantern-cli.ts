/** Lantern contact and effort. A study frame maps back to the film clock
 * before solving either body. A layer selection never changes the motion. */
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {z} from 'zod'
import {stage} from '../film/storage/files'
import {raster,validate} from '../../examples/life/return/drawing.mts'
import {type Take,takeSchema,limit,act,clock} from '../../examples/life/lantern/score.mts'
import {levels} from '../../examples/life/lantern/stage.mts'
import {drawing} from '../../examples/life/lantern/drawing.mts'
import {shot} from '../../examples/life/lantern/shots.mts'
import {inspect} from '../../examples/life/lantern/check.mts'
import {stations,bodyKg} from '../../examples/life/lantern/effort.mts'
import {audit} from '../../examples/life/lantern/audit.mts'

export const lanternPage=z.object({
  t:z.number().int().positive(),take:takeSchema,
  include:z.array(z.enum(levels)).min(1).refine(v=>new Set(v).size===v.length).optional()
}).strict().refine(j=>j.t<=limit(j.take),'Outside the selected performance')
export function contacts(t:number,options:Take){
  const take=takeSchema.parse(options)
  const tick=clock(t,take),part=shot(tick)[1]
  if(tick<91||tick>1230)return {ok:true,t,tick,part,scope:'no actors on deck'}
  const f=act(tick,take.load),{lamp:l}=f,q=inspect(f)
  return {ok:q.errors.length===0,t,tick,part,load:take.load,errors:q.errors,
    lamp:{massKg:l.kg,grip:l.bar.center,pivot:l.pivot,center:l.center,velocity:l.velocity,
      floorClearance:q.underGlass,tilt:l.tilt,effort:l.effort},
    supportLine:{...stations(f).support,bodyKg,model:'Illustrative mass cue in deck units. Excludes inertia.'},
    support:q.contactRows,deck:l.deck.turn,hand:q.hand,drift:q.slip,ground:q.floorError,
    cameraDrift:q.pixelError,hingeDrift:q.pivotError,wrist:q.maxWrist,armError:q.armError}
}
export async function lanternCommand(arg:string,flags:Record<string,string>){
  const names=['take','source','frame','load','out','width','pass','layers','check','through','json']
  for(const key of Object.keys(flags))if(!names.includes(key))throw Error('Unknown lantern option --'+key)
  const read=(file:string)=>JSON.parse(readFileSync(resolve(file),'utf8'))
  const src=lanternPage.parse(flags.source?read(flags.source):{t:1,take:{}})
  const take=flags.take?takeSchema.parse(read(flags.take)):src.take
  const job=lanternPage.parse({t:Number(flags.frame??src.t),include:flags.layers?.split(',')??src.include,take:{
    performance:arg||take.performance,pass:flags.pass??take.pass,load:flags.load??take.load
  }})
  const {t,take:settings}=job
  if(z.enum(['true','false']).parse(flags.check??'false')==='true'){
    if(flags.out)throw Error('Omit --out to run a check')
    if(flags.through){
      const end=z.coerce.number().int().min(t+1).max(limit(settings)).parse(flags.through)
      return audit(settings.load,clock(t,settings),clock(end,settings))
    }
    return contacts(t,settings)
  }
  if(flags.through)throw Error('Use --through with --check for the deck sequence')
  if(!flags.out)throw Error('Choose a new --out folder or use --check')
  const out=resolve(flags.out)
  const width=z.coerce.number().int().min(320).max(7680).multipleOf(16).parse(flags.width??1920)
  const metrics=contacts(t,settings)
  if(!metrics.ok)throw Error('Resolve contacts before drawing. Run with --check')
  const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files=['frame.svg','frame.png','Take.json','source.json','contacts.json']
  mkdirSync(dirname(out),{recursive:true})
  const scene=drawing(t,settings)
  await stage(out,[],width*width*3,0,async root=>{
    const svg=scene.image(job.include?levels.filter(k=>job.include!.includes(k)):levels)
    validate(svg)
    const png=raster(svg,width).asPng()
    const contents=[svg,png,json(settings),json(job),json(metrics)]
    files.forEach((name,i)=>writeFileSync(join(root!,name),contents[i]!,{flag:'wx'}))
  })
  const {world,cast,part,tick}=scene
  return {out,files,t,tick,part,cast,world,width,take:settings,quality:'detailed',ok:true}
}
