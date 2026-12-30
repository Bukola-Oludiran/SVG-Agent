/** Draw or audit a registered performance from an exposure or a saved
 * direction recipe. Existing art is never used as a pose source. */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {recipe,still,poseFrom,drawStill} from '../../examples/life/wind/recipe.mts'
import {inspect} from '../../examples/life/wind/rig.mts'

const data=(q:unknown)=>JSON.stringify(q,null,2)+'\n'
export function windingCommand(arg:string,flags:Record<string,string>){
  const keys=['frame','source','out','shot','quality','pass','width','azimuth','elevation','resistance','plain','json','check']
  for(const key of Object.keys(flags))if(!keys.includes(key))throw Error('Unknown winding option --'+key)
  if(arg&&arg!=='clock')throw Error('Use construct winding clock [--frame 1..540] --out <new folder>.')
  if(flags.source&&flags.frame)throw Error('Choose an exposure or a saved direction.')
  const source=flags.source?recipe.parse(JSON.parse(readFileSync(resolve(flags.source),'utf8'))):still(Number(flags.frame??334))
  const width=Number(flags.width??1920)
  if(!Number.isInteger(width)||width<320||width>7680||width%16)throw Error('Use a multiple of 16 from 320 to 7680 for the 16 by 9 width.')
  const parse=(key:string)=>{
    if(!['true','false'].includes(flags[key]!))throw Error('Use true or false for --'+key)
    return flags[key]==='true'
  }
  const check=flags.check!==undefined&&parse('check')
  const folder=flags.out?resolve(flags.out):undefined
  if(!check&&(!folder||existsSync(folder)))throw Error('Use --out with a new folder or --check for measurements.')
  if(flags.resistance!==undefined)source.edit.resistance=Number(flags.resistance)
  const print:Record<string,unknown>={...source.print}
  if(flags.shot&&flags.shot!==source.print.shot){
    delete print.azimuth
    delete print.elevation
  }
  for(const k of ['shot','quality','pass'])if(flags[k]!==undefined)print[k]=flags[k]
  for(const k of ['azimuth','elevation'])if(flags[k]!==undefined)print[k]=Number(flags[k])
  if(flags.plain!==undefined)print.plain=parse('plain')
  const job=recipe.parse({...source,print})
  const pose=poseFrom(job)
  const details={frame:job.t,shot:job.print.shot,drive:pose.drive,quality:job.print.quality,pass:job.print.pass}
  if(check)return {...details,...inspect(pose)}
  const {svg,metrics,triangles,frame}=drawStill(job)
  const image=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:width}}).render().asPng()
  const contents={'frame.svg':svg,'frame.png':image,'source.json':data(job),
    'contacts.json':data({...details,...metrics,triangles,azimuth:frame.azimuth,elevation:frame.elevation})}
  mkdirSync(dirname(folder!),{recursive:true})
  mkdirSync(folder!)
  for(const [name,value] of Object.entries(contents))writeFileSync(resolve(folder!,name),value,{flag:'wx'})
  return {folder,files:Object.keys(contents),...details,triangles,ok:metrics.ok}
}
