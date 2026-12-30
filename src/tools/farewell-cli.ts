/** Render one drawing from the same timed pose that drives the movie. */
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {z} from 'zod'
import {stage} from '../film/storage/files'
import {raster,validate} from '../../examples/life/return/drawing.mts'
import {levels} from '../../examples/life/lantern/stage.mts'
import {takeSchema,exposure} from '../../examples/life/farewell/score.mts'
import {poseFor,picture} from '../../examples/life/farewell/drawing.mts'
import {check,audit} from '../../examples/life/farewell/check.mts'

const page=z.object({
  t:z.number().int().positive(),take:takeSchema,
  pass:z.enum(['color','lines','flat','silhouette']).default('color'),
  include:z.array(z.enum(levels)).min(1).refine(a=>new Set(a).size===a.length).optional(),
  width:z.coerce.number().int().min(320).max(7680).multipleOf(16).default(1920)
}).strict()
type Recipe=z.output<typeof page>
type Flags=Record<string,string>
type Pose=ReturnType<typeof poseFor>
const read=(s:string)=>JSON.parse(readFileSync(resolve(s),'utf8'))

function validateOptions(flags:Flags){
  const names=['source','take','direction','layers','frame','width','out','pass','check','through','json']
  for(const name of Object.keys(flags)){
    if(!names.includes(name))throw Error('Unknown farewell option --'+name)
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
  const direction=flags.direction??take.direction
  const t=Number(flags.frame??src.t)
  const include=flags.layers?.split(',')??src.include
  const pass=flags.pass??src.pass,width=flags.width??src.width
  return page.parse({t,take:{direction,performance:arg||take.performance},include,pass,width})
}

function inspect(pose:Pose){
  if(!pose)return {ok:true,scope:'exterior'}
  const q=check(pose)
  return {ok:q.errors.length===0,errors:q.errors,hand:q.hand,support:q.contactRows,
    clearance:q.underGlass,drift:q.slip,ground:q.floorError,pivot:q.pivotError,wrist:q.maxWrist}
}

async function publish(out:string,recipe:Recipe,pose:Pose){
  const metrics=inspect(pose)
  if(!metrics.ok)throw Error('Resolve contacts before drawing. Run with --check')
  const {t,take,include,pass,width}=recipe
  const clock=exposure(t,take)
  const {plate,state}=picture(clock,pose,pass)
  const svg=plate.image(include?levels.filter(k=>include.includes(k)):levels)
  validate(svg)
  const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files=['frame.svg','frame.png','Take.json','source.json','contacts.json']
  mkdirSync(dirname(out),{recursive:true})
  await stage(out,[],width*width*3,0,async root=>{
    const contents=[svg,raster(svg,width).asPng(),json(take),json(recipe),json(metrics)]
    files.forEach((name,i)=>writeFileSync(join(root!,name),contents[i]!,{flag:'wx'}))
  })
  return {...clock,...state,out,files,pass,width,cast:plate.cast,quality:'detailed',ok:true}
}

export async function farewellCommand(arg:string,flags:Flags){
  const recipe=settings(arg,flags)
  if(flags.through!==undefined)return audit(recipe.t,Number(flags.through),recipe.take)
  const clock=exposure(recipe.t,recipe.take)
  const pose=poseFor(clock)
  if(flags.check==='true')return {...clock,...inspect(pose)}
  if(!flags.out)throw Error('Use --out NEW_DIR or --check')
  return publish(resolve(flags.out),recipe,pose)
}
