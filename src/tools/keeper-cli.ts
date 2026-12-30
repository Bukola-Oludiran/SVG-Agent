/** Rebuild a single drawing in a new folder. --check writes nothing. */
import {existsSync,readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {still,recipe,drawStill,inspectStill} from '../../examples/life/keeper/recipe.mts'
import {inspectRange} from '../../examples/life/keeper/sweep.mts'
import {selectedPanels} from '../construction/contact/motion'
import {recipe as takeSpec,alternate} from '../../examples/life/keeper/timeline.mts'

export function keeperCommand(arg:string,flags:Record<string,string>){
  const allowed=['source','take','frame','through','samples','swept','out','quality','width','pass','plain','layers','json','check','only','orbit','lift','yaw','tide','wing','shoal']
  for(const k of Object.keys(flags))if(!allowed.includes(k))throw Error('Unknown keeper option --'+k)
  if(arg&&arg!=='dawn')throw Error('Use construct keeper dawn --frame 636 --out <new folder>')
  const load=(file:string)=>JSON.parse(readFileSync(resolve(file),'utf8'))
  const boolean=(k:string)=>{
    if(flags[k]!=='true'&&flags[k]!=='false')throw Error('Use true or false for --'+k)
    return flags[k]==='true'
  }
  const job=flags.source?recipe.parse(load(flags.source)):still(636)
  if(flags.frame!==undefined)job.t=Number(flags.frame)
  const edit:Record<string,unknown>=flags.take?takeSpec.parse(flags.take==='main'?{}:flags.take==='alternate'?alternate:load(flags.take)):{...job.edit}
  for(const k of ['orbit','lift','yaw','tide','wing','shoal'])if(flags[k]!==undefined)edit[k]=Number(flags[k])
  if(flags.only!==undefined)edit.only=flags.only==='all'?undefined:flags.only.split(',')
  const input=recipe.parse({...job,edit,quality:flags.quality??job.quality,pass:flags.pass??job.pass,
    plain:flags.plain===undefined?job.plain:boolean('plain'),include:flags.layers?.split(',')??job.include})
  const width=Number(flags.width??1920)
  if(!Number.isInteger(width)||width<320||width>7680||width%16)throw Error('Use a width from 320 to 7680 in multiples of 16')
  if(flags.through!==undefined||flags.samples!==undefined||flags.swept!==undefined){
    if(flags.check!=='true'||!flags.through||flags.out||(!flags.frame&&!flags.source))
      throw Error('Use --check --frame 391 --through 465 --samples 2 to inspect a range')
    const tests=flags.swept===undefined?[]:selectedPanels(flags.swept)
    return inspectRange(input.t,Number(flags.through),Number(flags.samples??2),input.edit,undefined,tests)
  }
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
    width,triangles,contact:metrics.touch,goal:metrics.target,load:metrics.key.length,stretch:metrics.stretch,ok:metrics.ok}
}
