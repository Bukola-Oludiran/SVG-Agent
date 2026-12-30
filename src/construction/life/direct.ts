/** Direct one drawing. Retain foot contact under a weight shift. Solve
 * each moved extremity in 3D, then return ordinary replayable moves.
 * This limits reach only. Balance and collision still need an artist. */
import {z} from 'zod'
import {add,sub,mul,length,dist,vec,type V} from '../space'
import {reachChain} from '../pose'
import {cues,type LifeCues,type Link} from './cues'
import {shoulderPivot} from './shoulder'
import {editLifePose,shoulderMode,type LifeMoves} from './adjust'

const turn=z.object({turn:vec.optional()}).strict()
const translation=z.object({by:vec.optional()}).strict()
const target=turn.merge(translation)
const hand=target.extend({shoulder:shoulderMode.optional()})
export const lifeDirection=z.object({
  body:translation.optional(),chest:turn.optional(),neck:turn.optional(),head:turn.optional(),
  leftHand:hand.optional(),rightHand:hand.optional(),leftFoot:target.optional(),rightFoot:target.optional()
}).strict()
export type LifeDirection=z.input<typeof lifeDirection>
export type Contact='leftHand'|'rightHand'|'leftFoot'|'rightFoot'
export const targets:Record<Contact,Link>={leftHand:'leftArm',rightHand:'rightArm',leftFoot:'leftLeg',rightFoot:'rightLeg'}
const nonzero=(x?:V):x is V=>!!x&&length(x)>.000001

function supported(pose:LifeCues,delta:V){
  const legs=(['leftLeg','rightLeg'] as const).map(k=>cues(pose,k))
  let fraction=1
  // The ray of the hip shift must stay inside each leg's reachable
  // shell. Intersect analytically. This also handles nearly straight
  // legs and a source pose that already exceeds the normal bend limit.
  for(const q of legs){
    const ray=sub(q.a,q.c),d=length(ray)
    const min=Math.min(d,dist(q.a,reachChain(q.a,q.a,q.c,q.upper,q.lower).tip))
    const max=Math.max(d,q.upper+q.lower)
    const a=length(delta)**2
    const b=ray[0]*delta[0]+ray[1]*delta[1]+ray[2]*delta[2]
    const root=(r:number)=>Math.sqrt(Math.max(0,b*b-a*(d*d-r*r)))
    fraction=Math.min(fraction,(-b+root(max))/a)
    if(b<0&&b*b>a*(d*d-min*min))fraction=Math.min(fraction,(-b-root(min))/a)
  }
  return mul(delta,Math.max(0,fraction))
}
export function directLifePose(source:LifeCues,direction:LifeDirection){
  const draft=lifeDirection.parse(direction),moves:LifeMoves=[],limited:(keyof LifeDirection)[]=[]
  if(nonzero(draft.body?.by)){
    const by=supported(source,draft.body.by)
    if(dist(draft.body.by,by)>.00001)limited.push('body')
    if(nonzero(by))moves.push({part:'body',by,hold:['leftFoot','rightFoot']})
  }
  for(const part of ['chest','neck','head'] as const){
    const turn=draft[part]?.turn
    if(nonzero(turn))moves.push({part,turn})
  }
  const base=moves.length?editLifePose(source,moves):source
  for(const part of Object.keys(targets) as Contact[]){
    const edit=draft[part]
    if(!edit)continue
    const m:LifeMoves[number]={part}
    if(nonzero(edit.by)){
      const q=cues(base,targets[part])
      const dst=add(q.c,edit.by)
      const mode=('shoulder' in edit?edit.shoulder:undefined)??'follow'
      const pivot=q.arm?shoulderPivot(base,q.side):undefined
      const root=(tip:V)=>pivot?pivot.at(tip,mode).joint:q.a
      // Solve in the space of the *moving* socket. An early clamp against
      // a fixed shoulder would shorten the reach and unplant the hand.
      const fit=(p:V)=>reachChain(root(p),p,q.out,q.upper,q.lower)
      let tip=dst
      for(let k=0;k<24;k++){
        const hit=fit(tip)
        if(hit.residual<1e-8)break
        tip=hit.tip
      }
      if(fit(tip).residual>1e-6){
        // A very sharp change of target can make the iteration alternate.
        // Find the last legal point along the requested move instead.
        let lo=0,hi=1
        for(let k=0;k<36;k++){
          const t=(lo+hi)*.5
          if(fit(add(q.c,edit.by,t)).residual<1e-8)lo=t
          else hi=t
        }
        tip=add(q.c,edit.by,lo)
      }
      if(dist(tip,dst)>1e-5)limited.push(part)
      const by=sub(tip,q.c)
      if(nonzero(by)){
        m.by=by
        if(q.arm)m.shoulder=mode
      }
    }
    if(nonzero(edit.turn))m.turn=edit.turn
    if(m.by||m.turn)moves.push(m)
  }
  const pose=moves.length?editLifePose(source,moves):source
  return {pose,moves,limited}
}
