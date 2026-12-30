/** Publish one independent proof with the shot choices used by the film. */
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {z} from 'zod'
import {stage} from '../film/storage/files'
import {decisionReport,reviewAngle} from '../../examples/life/below/review-depth.mts'
import {lockStudy} from '../../examples/life/below/lock.mts'
import {birdStudy} from '../../examples/life/below/plumage.mts'
import {validate,raster} from '../../examples/life/return/drawing.mts'

const proof=z.object({
  azimuth:z.coerce.number().min(-360).max(360).default(35),
  elevation:z.coerce.number().min(-70).max(70).default(9),
  pass:z.enum(['color','flat']).default('flat'),
  width:z.coerce.number().int().min(320).max(3840).multipleOf(16).default(1920),
  out:z.string().min(1),json:z.enum(['true','false']).optional()
}).strict()
type Settings=z.output<typeof proof>
type Evidence=ReturnType<typeof reviewAngle>[number]

function publish(dir:string,s:Settings,study:Evidence){
  const {part,flat,checked}=study
  const color=()=>part==='lock'?lockStudy(s):birdStudy(part==='pip'?'pip':'copper',s).svg
  const svg=s.pass==='flat'?flat:color()
  validate(svg)
  writeFileSync(join(dir,part+'.svg'),svg,{flag:'wx'})
  writeFileSync(join(dir,part+'.png'),raster(svg,s.width).asPng(),{flag:'wx'})
  return {part,checked}
}

export async function depthCommand(flags:Record<string,string>){
  const options=proof.parse(flags)
  const {azimuth,elevation,pass,width}=options,out=resolve(options.out)
  mkdirSync(dirname(out),{recursive:true})
  const shots=decisionReport()
  await stage(out,[],width*width*9,2**30,async target=>{
    const studies=reviewAngle(azimuth,elevation).map(study=>publish(target!,options,study))
    const report={azimuth,elevation,pass,width,film:[3840,2160],studies,shots}
    writeFileSync(join(target!,'Depth.json'),JSON.stringify(report,null,2)+'\n',{flag:'wx'})
  })
  return {ok:true,out,azimuth,elevation,pass,width,report:join(out,'Depth.json')}
}
