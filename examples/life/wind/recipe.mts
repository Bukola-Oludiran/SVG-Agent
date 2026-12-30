/** Save editable direction and reproduce a frame without evaluating
 * earlier exposures. The key path and set marks live in score.mts. */
import {z} from 'zod'
import {lifeDrawing} from '../../../src/construction/life/model.ts'
import {act,frames} from './score.mts'
import {type Take,framing,layers} from './scene.mts'
import {doc} from './ink.mts'
import {inspect} from './rig.mts'
const n=z.number().finite()
const vector=(a:number)=>z.tuple([n.min(-a).max(a),n.min(-a).max(a),n.min(-a).max(a)])
const appearance=lifeDrawing.pick({expression:true,strength:true,gaze:true,mouth:true,blink:true}).partial()
export const recipe=z.object({
  format:z.literal('first-tick/v1'),t:n.min(1).max(frames),
  edit:z.object({
    resistance:n.min(0).max(1.1).default(1),stance:vector(.116).optional(),
    ribs:vector(12).optional(),neck:vector(38).optional(),face:appearance.optional()
  }).strict().default({}),
  print:z.object({
    shot:z.enum(['film','wide','hands','study','grip']).default('film'),
    quality:z.enum(['standard','detailed']).default('detailed'),
    pass:z.enum(['color','flat','lines','ink','shadows','structure','silhouette','form']).default('color'),
    plain:z.boolean().default(false),azimuth:n.min(-180).max(180).optional(),elevation:n.min(-60).max(60).optional()
  }).strict()
}).strict()
export type Recipe=z.output<typeof recipe>
export function still(t:number,print:z.input<typeof recipe>['print']={}){
  return recipe.parse({format:'first-tick/v1',t,print})
}
export function settings(r:Recipe):Take{
  const {print,edit,t}=r
  const {shot,azimuth,elevation,quality,pass}=print
  const study=shot==='study'||shot==='grip'
  if(!study&&(azimuth!==undefined||elevation!==undefined))throw Error('Use study or grip for an independent camera.')
  if(shot==='hands'&&(t<190||t>404))throw Error('Use hands from frame 190 through 404 or grip at any time.')
  const lens=shot==='wide'||shot==='study'?'coda':shot==='hands'||shot==='grip'?'socket':undefined
  return {lens,pass,quality,plain:print.plain||pass!=='color',study,edit,
    azimuth:azimuth??(shot==='wide'?11:shot==='study'?26:undefined),
    elevation:elevation??(shot==='wide'?4.37:shot==='study'?4:undefined)}
}
export function poseFrom(input:unknown){
  const r=recipe.parse(input),opt=settings(r)
  const {azimuth,elevation}=framing(r.t,opt)
  return act(r.t,{azimuth,elevation,pass:r.print.pass,quality:r.print.quality},r.edit)
}
export function drawStill(input:unknown){
  const r=recipe.parse(input)
  const q=layers(r.t,settings(r))
  const metrics=inspect(q.scene)
  if(!metrics.ok)throw Error('Revise the edited reach or contacts. '+metrics.errors.join(', '))
  const {set,machine,actor,top,defs}=q
  return {svg:doc(defs+set+machine+actor+top),metrics,triangles:q.triangles,frame:q.frame}
}
