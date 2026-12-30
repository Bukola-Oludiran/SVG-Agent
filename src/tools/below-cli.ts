/** Render one drawing from the same timed pose that drives the movie. */
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {z} from 'zod'
import {stage} from '../film/storage/files'
import {raster,validate} from '../../examples/life/return/drawing.mts'
import {levels} from '../../examples/life/lantern/stage.mts'
import {takeSchema,exposure} from '../../examples/life/below/score.mts'
import {art,finish} from '../../examples/life/below/drawing.mts'
import {probe,audit} from '../../examples/life/below/check.mts'

const page=z.object({
  t:z.number().int().positive(),take:takeSchema,
  pass:finish.default('color'),
  include:z.array(z.enum(levels)).min(1).refine(a=>new Set(a).size===a.length).optional(),
  width:z.coerce.number().int().min(320).max(7680).multipleOf(16).default(1920)
}).strict()
type Recipe=z.output<typeof page>
type Flags=Record<string,string>
const read=(s:string)=>JSON.parse(readFileSync(resolve(s),'utf8'))

function validateOptions(flags:Flags){
  const names=['source','answer-delay','take','layers','frame','width','out','pass','check','through','json']
  for(const name of Object.keys(flags)){
    if(!names.includes(name))throw Error('Unknown below option --'+name)
  }
  if(flags.through!==undefined&&flags.check!=='true')throw Error('Use --through with --check')
  if(flags.source&&flags.take)throw Error('Choose --source or --take')
  if(flags.check==='true'&&flags.out)throw Error('Choose --check or --out')
  z.enum(['true','false']).parse(flags.check??'false')
}

function settings(arg:string,flags:Flags){
  validateOptions(flags)
  const src=page.parse(flags.source?read(flags.source):{t:1,take:{}})
  const take=flags.take?takeSchema.parse(read(flags.take)):src.take
  const t=Number(flags.frame??src.t)
  const include=flags.layers?.split(',')??src.include
  const pass=flags.pass??src.pass,width=flags.width??src.width
  const delay=flags['answer-delay']
  const answerDelay=delay===undefined?take.answerDelay:Number(z.string().regex(/^(?:[0-9]|1[0-2])$/).parse(delay))
  return page.parse({t,take:{performance:arg||take.performance,answerDelay},include,pass,width})
}

async function publish(out:string,recipe:Recipe,clock:ReturnType<typeof exposure>){
  const metrics=probe(clock)
  if(!metrics.ok)throw Error('Resolve contacts before drawing. Run with --check')
  const {t,take,include,pass,width}=recipe
  const plate=art(t,take,pass)
  const svg=plate.image(include?levels.filter(k=>include.includes(k)):levels)
  validate(svg)
  const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files=['frame.svg','frame.png','Take.json','source.json','contacts.json']
  mkdirSync(dirname(out),{recursive:true})
  await stage(out,[],width*width*3,0,async root=>{
    const contents=[svg,raster(svg,width).asPng(),json(take),json(recipe),json(metrics)]
    files.forEach((name,i)=>writeFileSync(join(root!,name),contents[i]!,{flag:'wx'}))
  })
  return {...clock,out,files,pass,width,cast:plate.cast,quality:'detailed',ok:true}
}

export async function belowCommand(arg:string,flags:Flags){
  if(arg==='depth')return (await import('./depth-cli')).depthCommand(flags)
  const recipe=settings(arg,flags)
  if(flags.through!==undefined)return audit(recipe.t,Number(flags.through),recipe.take)
  const clock=exposure(recipe.t,recipe.take)
  if(flags.check==='true')return {...clock,...probe(clock)}
  if(!flags.out)throw Error('Use --out NEW_DIR or --check')
  return publish(resolve(flags.out),recipe,clock)
}
