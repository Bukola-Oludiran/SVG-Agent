/** Make a new action from sparse cues. Edit in 3D before solving the
 * bends. A planted contact includes every knuckle or toe marker. */
import {z} from 'zod'
import {add,sub,rotate,vec,type V} from '../space'
import {turnNeck} from './neck'
import {shoulderPivot} from './shoulder'
import {lifeCues,type LifeCues,cueNames} from './cues'

const contact=z.enum(['leftHand','rightHand','leftFoot','rightFoot'])
const part=z.enum(['body','chest','head','neck','leftShoulder','rightShoulder','leftHand','rightHand','leftFoot','rightFoot'])
export const shoulderMode=z.enum(['fixed','follow','brace'])
const degrees=z.number().finite().min(-90).max(90)
const angles=z.tuple([degrees,degrees])
const movement=z.object({
  collar:angles.optional(),socket:angles.optional(),
  part,shoulder:shoulderMode.optional(),turn:vec.optional(),by:vec.optional(),to:vec.optional(),hold:z.array(contact).max(4).optional()
}).strict().superRefine((m,ctx)=>{
  function reject(message:string){ctx.addIssue({code:'custom',message})}
  if(m.part==='leftShoulder'||m.part==='rightShoulder'){
    if(!m.collar&&!m.socket)reject('Set collar or socket rotation as [lift, forward] in degrees.')
    if(m.by||m.to||m.hold||m.shoulder||m.turn)reject('Use only collar and socket for a shoulder turn.')
    return
  }
  if(m.collar||m.socket)reject('Choose leftShoulder or rightShoulder to turn the shoulder.')
  if(m.shoulder&&(!m.part.endsWith('Hand')||!(m.by||m.to)))reject('Set a shoulder response on a hand target only.')
  if(!m.by&&!m.to&&!m.turn)reject('Set a rotation, translation or target.')
  if(m.by&&m.to)reject('Use either a relative or an absolute target.')
  if((m.by||m.to)&&(m.part==='chest'||m.part==='head'||m.part==='neck'))reject('Use turn for chest, neck and head moves.')
  if(m.hold&&m.part!=='chest'&&m.part!=='body')reject('Only a body or chest move can hold contacts.')
  if(m.part==='chest'&&m.hold?.some(k=>k.endsWith('Foot')))reject('Chest rotation already leaves both feet in place.')
})
export const lifeMoves=z.array(movement).min(1).max(64)
export type LifeMoves=z.input<typeof lifeMoves>
const pivot={body:'base',chest:'waist',head:'head',leftHand:'leftWrist',rightHand:'rightWrist',
  leftFoot:'leftAnkle',rightFoot:'rightAnkle'}
const group=(s:string)=>{
  const side=s.startsWith('left')?'left':s.startsWith('right')?'right':''
  if(side&&/(Wrist|Thumb|Index|Middle|Pinky|Ring|F[1-5][1-3])$/.test(s))return side+'Hand'
  if(side&&/(Ankle|Big|Toe|Little)$/.test(s))return side+'Foot'
  if(['head','chin','top'].includes(s)||s.endsWith('Eye'))return 'head'
  if(['spine','neck','chest'].includes(s)||/(Collar|Shoulder|Scapula)$/.test(s))return 'chest'
  return 'body'
}
export function editLifePose(pose:LifeCues,operations:LifeMoves){
  const copy=lifeCues.parse(pose),p=copy.points
  for(const m of lifeMoves.parse(operations)){
    if(m.part==='leftShoulder'||m.part==='rightShoulder'){
      const side=m.part==='leftShoulder'?'left':'right'
      const {blade,joint}=shoulderPivot(copy,side).manual(m.collar,m.socket)
      p[side+'Scapula']=blade
      p[m.part]=joint
      continue
    }
    if(m.part==='neck'){
      turnNeck(copy,m.turn!)
      continue
    }
    const original=p[pivot[m.part]]!
    const dst=m.to??(m.by?add(original,m.by):original)
    // Raw recorded moves stay literal unless they name a shoulder mode.
    if(m.shoulder&&m.shoulder!=='fixed'){
      const side=m.part==='leftHand'?'left':'right'
      const {blade,joint}=shoulderPivot(copy,side).at(dst,m.shoulder)
      p[side+'Scapula']=blade
      p[side+'Shoulder']=joint
    }
    if(copy.neckLinks&&(m.part==='body'||m.part==='chest')){
      const bend=copy.neckLinks
      const spin=(a:V)=>m.turn?rotate(a,m.turn):a
      bend.lower=add(dst,spin(sub(bend.lower,original)))
      bend.upper=add(dst,spin(sub(bend.upper,original)))
      bend.across=[spin(bend.across[0]),spin(bend.across[1]),spin(bend.across[2])]
    }
    const held=new Set<string>(m.hold??[])
    for(const key of cueNames){
      const kind=group(key)
      if(held.has(kind))continue
      if(m.part!=='body'&&kind!==m.part&&!(m.part==='chest'&&kind!=='body'&&!kind.endsWith('Foot')))continue
      const rel:V=sub(p[key]!,original)
      p[key]=add(dst,m.turn?rotate(rel,m.turn):rel)
    }
  }
  return lifeCues.parse(copy)
}
