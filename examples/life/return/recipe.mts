/** Keep the take independent of the lens. A projection is a request for
 * part or all of a drawing from one verified instant of that take. */
import {z} from 'zod'
import {compose,levels} from './scene.mts'
import {act,takeSchema,recipe,type Take} from './score.mts'
import {check} from './set.mts'
import {registration,audit} from './audit.mts'
import {bind,owners,type Ownership} from '../../../src/construction/performance/custody.ts'

export const page=z.object({
  format:z.literal('six-return/v1').default('six-return/v1'),
  t:z.number().int().min(1).max(240).default(36),
  camera:z.enum(['river','tower','close']).default('river'),
  take:takeSchema.default(takeSchema.parse({})),
  pass:z.enum(['color','lines','flat','silhouette']).default('color'),
  plain:z.boolean().default(false),
  include:z.array(z.enum(levels)).min(1).refine(xs=>new Set(xs).size===xs.length,'Select each level once').default([...levels])
}).strict()

export function useOwners(plan:Ownership){
  const exchange=bind(plan,recipe())
  return exchange.take.actor
}
export function drawStill(raw:unknown){
  const job=page.parse(raw),f=act(job.t,job.take)
  const report=check(f),screens=registration(f)
  if(!report.ok||report.unchecked.length||screens.some(s=>s.pixels>1e-5))
    throw Error('Check contact and registration before rendering frame '+f.t)
  const drawing=compose(f,job.camera,{plain:job.plain||job.pass!=='color',pass:job.pass})
  return {job,svg:drawing.image(levels.filter(k=>job.include.includes(k))),cast:drawing.cast,
    metrics:{report,screens,load:f.load,owners:owners(f.x)}}
}
export function inspectRange(take:Take,first:number,last:number,steps:number){
  if(!Number.isInteger(last)||last>240||last<first||first<1)throw Error('Use rows 1 through 240')
  const faults=[],peak:Record<string,number>={}
  let samples=0,drawings=0,pads=0,meet=0,marks=0,intervals=0
  const motion={arms:0,garmentsAndSet:0,triangles:0,splits:0,fingerPlanes:0,unresolved:0}
  for(const q of audit(take,first,last,steps)){
    if(!q.ok)faults.push({t:q.t,problems:q.problems})
    for(const [k,v] of Object.entries(q.measures))peak[k]=Math.max(peak[k]??0,v)
    samples++
    if(Number.isInteger(q.t))drawings++
    pads+=q.report.contacts.filter(c=>c.weight>0).length
    if(q.report.touch)meet++
    marks+=q.report.detail!.people.reduce((n,p)=>n+p.ground!.support.length,0)
    if(q.sweep){
      intervals++
      if(!q.paths)throw Error('Missing arm paths')
      if(q.paths.planeGaps)motion.fingerPlanes++
      for(const v of q.sweep)motion.garmentsAndSet+=v.pairs
      for(const v of q.paths.traces)motion.arms+=v.pairs
      for(const v of [...q.sweep,...q.paths.traces]){
        motion.triangles+=v.triangles;motion.splits+=v.splits
      }
      motion.unresolved+=q.paths.unresolved.length+q.sweep.reduce((n,v)=>n+v.unresolved.length,0)
    }
  }
  const cue=recipe(take)
  return {ok:!faults.length,first,last,steps,take,cue,owners:owners(cue),drawings,samples,intervals,
    supportedPads:pads,touchSamples:meet,soleMarks:marks,peak,motion,faults}
}
