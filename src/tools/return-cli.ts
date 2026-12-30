/** Render a camera or run the underlying contact tests without drawing. */
import {z} from 'zod'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {page,drawStill,inspectRange,useOwners} from '../../examples/life/return/recipe.mts'
import {takeSchema} from '../../examples/life/return/score.mts'

export function returnCommand(arg:string,flags:Record<string,string>){
  const allowed=['source','take','frame','carrier','owners','delay','through','samples','out','pass','width','plain','layers','check','json']
  for(const k of Object.keys(flags))if(!allowed.includes(k))throw Error('Unknown return option --'+k)
  const open=(path:string)=>JSON.parse(readFileSync(resolve(path),'utf8'))
  const yes=(s:string)=>z.enum(['true','false']).parse(s)==='true'
  const src=page.parse(flags.source?open(flags.source):{})
  const take=flags.take?takeSchema.parse(open(flags.take)):src.take
  if(flags.owners&&flags.carrier)throw Error('Select the carrier once')
  const carrier=flags.owners?useOwners(open(flags.owners)):flags.carrier??take.carrier
  const delay=flags.delay===undefined?take.delay:Number(flags.delay)
  const job=page.parse({...src,take:{carrier,delay},t:Number(flags.frame??src.t),camera:arg||src.camera,
    plain:flags.plain===undefined?src.plain:yes(flags.plain),pass:flags.pass??src.pass,include:flags.layers?.split(',')??src.include})
  if(flags.check!==undefined&&yes(flags.check)){
    if(flags.out)throw Error('--check writes no files. Omit --out')
    return inspectRange(job.take,job.t,Number(flags.through??job.t),Number(flags.samples??2))
  }
  if(flags.through||flags.samples)throw Error('Inspect a range with --check')
  if(!flags.out||existsSync(resolve(flags.out)))throw Error('Use --out <new folder> or --check')
  const folder=resolve(flags.out)
  const width=Number(flags.width??1920)
  if(!Number.isInteger(width)||width<320||width>7680||width%16)throw Error('Use a width of 320 through 7680 in multiples of 16')
  const {svg,metrics,cast}=drawStill(job)
  const png=new Resvg(svg,{fitTo:{mode:'width',value:width},font:{loadSystemFonts:false}}).render().asPng()
  const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files={'frame.svg':svg,'frame.png':png,'source.json':json(job),'Take.json':json(job.take),
    'owners.json':json(metrics.owners),'contacts.json':json(metrics)}
  mkdirSync(dirname(folder),{recursive:true})
  mkdirSync(folder)
  for(const [name,bytes] of Object.entries(files))writeFileSync(join(folder,name),bytes,{flag:'wx'})
  return {folder,frame:job.t,view:job.camera,width,take:job.take,cast,state:metrics.load.state,share:metrics.load.share,
    quality:'detailed',pass:job.pass,ok:metrics.report.ok,files:Object.keys(files)}
}
