/** Rebuild a single drawing in a new folder. --check writes nothing. */
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {still,recipe,drawStill,inspectStill} from '../../examples/life/passage/recipe.mts'
import {takeSpec,alternate} from '../../examples/life/passage/timeline.mts'

export function travelCommand(arg:string,flags:Record<string,string>){
  const allowed=['source','take','frame','out','quality','width','pass','plain','layers','json','check','bank','orbit','height','energy']
  for(const k of Object.keys(flags))if(!allowed.includes(k))throw Error('Unknown travel option --'+k)
  if(arg&&arg!=='kingfisher')throw Error('Use construct travel kingfisher --frame 409 --out <new folder>')
  const load=(file:string)=>JSON.parse(readFileSync(resolve(file),'utf8'))
  const boolean=(k:string)=>{
    if(flags[k]!=='true'&&flags[k]!=='false')throw Error('Use true or false for --'+k)
    return flags[k]==='true'
  }
  const job=flags.source?recipe.parse(load(flags.source)):still(409)
  if(flags.frame!==undefined)job.t=Number(flags.frame)
  const edit:Record<string,unknown>=flags.take?takeSpec.parse(flags.take==='main'?{}:flags.take==='alternate'?alternate:load(flags.take)):{...job.edit}
  for(const k of ['bank','orbit','height','energy'])if(flags[k]!==undefined)edit[k]=Number(flags[k])
  const input=recipe.parse({...job,edit,quality:flags.quality??job.quality,pass:flags.pass??job.pass,
    plain:flags.plain===undefined?job.plain:boolean('plain'),include:flags.layers?.split(',')??job.include})
  const width=Number(flags.width??1920)
  if(!Number.isInteger(width)||width<320||width>7680||width%16)throw Error('Use a width from 320 to 7680 in multiples of 16')
  if(flags.check!==undefined&&boolean('check'))return inspectStill(input)
  const folder=flags.out?resolve(flags.out):undefined
  if(!folder||existsSync(folder))throw Error('Use a new folder for --out or use --check')
  const {svg,metrics,triangles}=drawStill(input)
  const png=new Resvg(svg,{fitTo:{mode:'width',value:width},font:{loadSystemFonts:false}}).render().asPng()
  const json=(v:unknown)=>JSON.stringify(v,null,2)+'\n'
  const files={'frame.svg':svg,'frame.png':png,'source.json':json(input),'take.json':json(input.edit),'contacts.json':json(metrics)}
  mkdirSync(dirname(folder),{recursive:true})
  mkdirSync(folder)
  for(const [name,data] of Object.entries(files))writeFileSync(resolve(folder,name),data,{flag:'wx'})
  return {folder,files:Object.keys(files),frame:input.t,pass:input.pass,quality:input.quality,cut:metrics.cut,
    width,triangles,onGlove:metrics.t<=26,oru:metrics.oru.loads.length,ama:metrics.ama.loads.length,ok:metrics.ok}
}
