/** A retake changes a bounded portion of the performance. Absolute
 * events and camera time stay on the film clock. Rows start at one. */
import {z} from 'zod'
import {cue} from '../winding/timing'
const row=z.number().int().positive()
const revision=z.object({
  start:row,arrive:row,depart:row,end:row,delay:z.number().int()
}).strict().superRefine(({start,arrive,depart,end,delay},ctx)=>{
  if(!(start<arrive&&arrive<=depart&&depart<end&&start<arrive+delay&&depart+delay<end))
    ctx.addIssue({code:'custom',message:'Leave room on both sides of the shifted action'})
})
export type Revision=z.input<typeof revision>
export function timing(edit:Revision){
  const {start,arrive,depart,end,delay}=revision.parse(edit)
  // A flat offset through the delivered action. A smooth join at the two
  // protected endpoints. Use a monotone ramp even for very large changes.
  return (t:number)=>{
    if(!Number.isFinite(t))throw Error('Expected a finite frame')
    if(!delay||t<=start||t>=end)return t
    if(t>=arrive+delay&&t<=depart+delay)return t-delay
    const entry=t<arrive+delay
    const x=entry?start:depart+delay,y=entry?arrive+delay:end
    const a=entry?start:depart,b=entry?arrive:end
    const u=(t-x)/(y-x),v=1-u
    const tangent=Math.min(y-x,(b-a)*2.6)
    return a+(b-a)*u*u*(1+2*v)+tangent*u*v*(1-2*u)
  }
}
const angle=z.number().finite().min(-65).max(65)
const crop=z.tuple([angle,angle,z.number().finite(),z.number().finite(),z.number().positive()])
export const exposure=z.object({row,view:crop}).strict()
export type Viewpoint=z.infer<typeof crop>
export type Exposure=z.infer<typeof exposure>
export const cameraCut=z.object({id:z.string().regex(/^[a-z][a-z0-9-]*$/),start:row,keys:z.array(exposure).min(1)}).strict()
export type CameraCut=z.infer<typeof cameraCut>
export function cameraTrack(table:CameraCut[],last:number){
  const parsed=z.array(cameraCut).nonempty().parse(table)
  const used=new Set<string>()
  for(const [i,cut] of parsed.entries()){
    if(used.has(cut.id)||(!i&&cut.start!==1)||cut.keys[0]!.row!==cut.start)throw Error('Give each cut a name and an initial camera')
    used.add(cut.id)
    for(const [j,key] of cut.keys.entries()){
      if(key.row<=(cut.keys[j-1]?.row??0)||key.row>=(parsed[i+1]?.start??last+1))throw Error('Keep camera keys inside the shot')
    }
  }
  return (t:number)=>{
    if(!(t>=1&&t<=last))throw Error('Camera time outside the shot')
    const cut=parsed.filter(k=>k.start<=t).at(-1)!
    const view=cut.keys[0]!.view.map((_,i)=>cue(t,...cut.keys.map(q=>[q.row,q.view[i]!] as [number,number]))) as Viewpoint
    return {id:cut.id,view}
  }
}
