/** Draw a registered exposure or resume from its editable two-actor pose. */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {resolve,dirname} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {recipe,still,poseFrom} from '../../examples/life/key/recipe.mts'
import {expose,lens} from '../../examples/life/key/scene.mts'
import {inspectTransfer} from '../construction/handoff/inspect'

const data=(q:unknown)=>JSON.stringify(q,null,2)+'\n'
export function handoffCommand(arg:string,flags:Record<string,string>){
  const keys=['frame','source','out','shot','quality','pass','width','azimuth','elevation','share','plain','json','check']
  for(const key of Object.keys(flags))if(!keys.includes(key))throw Error('Unknown handoff option --'+key)
  if(arg&&arg!=='key')throw Error('Use construct handoff key [--frame 1..240] --out <new folder>.')
  if(flags.source&&flags.frame)throw Error('Choose an exposure or a saved recipe.')
  const source=flags.source?recipe.parse(JSON.parse(readFileSync(resolve(flags.source),'utf8'))):still(Number(flags.frame??144))
  const width=Number(flags.width??1920)
  if(!Number.isInteger(width)||width<320||width>7680||width%16)throw Error('Use a multiple of 16 from 320 to 7680 for the 16:9 width.')
  const parse=(key:string)=>{
    if(!['true','false'].includes(flags[key]!))throw Error('Use true or false for --'+key)
    return flags[key]==='true'
  }
  const check=flags.check!==undefined&&parse('check')
  const folder=flags.out?resolve(flags.out):undefined
  if(!check&&(!folder||existsSync(folder)))throw Error('Use --out with a new folder or --check for measurements.')
  if(flags.share!==undefined)source.pose.cue.share=Number(flags.share)
  const print:Record<string,unknown>={...source.print}
  for(const k of ['shot','quality','pass'])if(flags[k]!==undefined)print[k]=flags[k]
  for(const k of ['azimuth','elevation'])if(flags[k]!==undefined)print[k]=Number(flags[k])
  if(flags.plain!==undefined)print.plain=parse('plain')
  const job=recipe.parse({...source,print})
  const use=lens(job.t,job.print.shot)
  if(use!=='hands'&&(job.print.azimuth!==undefined||job.print.elevation!==undefined))
    throw Error('Use --shot hands for a custom grip camera.')
  const scene=poseFrom(job),metrics=inspectTransfer(scene)
  if(!metrics.ok)throw Error('Check the grip and reach before drawing. '+JSON.stringify(metrics.hits)+' gap '+metrics.maxGap+' reach '+metrics.maxReach)
  if(check)return {frame:job.t,shot:use,...metrics}
  const {svg,hits,triangles}=expose(scene,job.print)
  const image=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:width}}).render().asPng()
  mkdirSync(dirname(folder!),{recursive:true})
  mkdirSync(folder!)
  const contents={'frame.svg':svg,'frame.png':image,'source.json':data(job),
    'contacts.json':data({...metrics,visibleSamples:hits,triangles})}
  for(const [name,value] of Object.entries(contents))writeFileSync(resolve(folder!,name),value,{flag:'wx'})
  return {folder,files:Object.keys(contents),frame:job.t,shot:use,quality:job.print.quality,pass:job.print.pass,
    oru:metrics.oru.weight,ama:metrics.ama.weight,contacts:metrics.oru.contactCount+metrics.ama.contactCount,ok:metrics.ok}
}
