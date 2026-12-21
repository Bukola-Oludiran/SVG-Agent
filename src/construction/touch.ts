/** Vary the pressure of a contour that passes behind a form. Work on
 * the continuous mark in drawing space. A cut made by visibility must
 * never create a new taper. Leave hand-authored pressure curves alone. */
import {z} from 'zod'
import {clamp} from './space'
export const touchSchema=z.object({
 edge:z.enum(['same','oval','flat','broad','full']),
 fine:z.enum(['same','slight','light','delicate']),
 angle:z.enum(['same','oval','flat','broad','wide']),
 loop:z.enum(['same','once','twice','soft','deep']),
}).strict()
export type Touch=z.infer<typeof touchSchema>
export const noTouch:Touch={edge:'same',fine:'same',angle:'same',loop:'same'}
const edges={same:[.178,1],oval:[.32,1.007],flat:[.44,1.022],broad:[.553,1.036],full:[.465,1.108]} as const
const pressure={same:1,slight:.916,light:.823,delicate:.741}
const angles={same:.142,oval:.259,flat:.371,broad:.472,wide:.584}
// The first and last pressure samples agree on a ring. Two changes per
// revolution give one long swell on the visible half of a hat or cuff.
const rings={same:[1,0,1],once:[1,.372,.921],twice:[2,.38,.966],soft:[2,.255,.824],deep:[2,.529,.865]} as const

export function touchLoad(q:Touch,overlap:boolean,closed:boolean,t:number,flat:number,strength:number,short:number){
  if(overlap){
    const [stress,load]=edges[q.edge]
    return load*(1+stress*flat*strength)
  }
  const [turns,depth,rest]=rings[q.loop]
  const arc=closed?(rest+depth*Math.sin(2*Math.PI*(turns*t+.115))):1
  // A tiny loop needs a little ink on its far side. Limit the amount
  // that both nib angle and wrist rotation can take out of the line.
  const release=1+(arc-1)*short
  return pressure[q.fine]*clamp(release*(1+angles[q.angle]*flat*strength),.263,1.772)
}
