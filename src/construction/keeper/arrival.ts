/** Brake on alternating feet. Until the checking heel strikes, the source
 * run owns the whole pose. Keep that heel in set space as the other foot
 * finishes its flight. Resolve the weight shift under both feet. */
import {type V,mix,lerp} from '../space'
import {type Run,type Motion,sign} from '../travel/stride'
import {wrapAngle,type Path} from '../travel/course'
import {rock,shoe} from '../winding/step'
import {cue} from '../winding/timing'
import {ease} from '../winding/spring'

export type Bearing={lateral:number,height:number,advance:number}
export function arrival(path:Path,run:Run,at:number){
  const a=run.steps.find(s=>s.t===at)
  if(!a||!run.steps[a.i+3])throw Error('Give the checking step a landing and two exit marks')
  const b=run.steps[a.i+1]!
  if(a.h!==b.h||b.s-a.s>1.64||a.leap||b.leap)throw Error('Finish with a short double support on the same level')
  const rollFrames=3.26,land=b.t,flatAt=land+rollFrames,settled=land+13
  const first=run.at(at),second=run.at(land)
  const front=(a.s+b.s)/2,lane=(a.lane+b.lane)/2,place=path(front,lane,a.h)
  const placement=(t:number)=>t>=land?place:run.mark(t)
  const k=sign(a.side)
  function sample(t:number,weight:Bearing):Motion{
    if(t<at)return run.at(t)
    const entry=run.at(Math.min(t,land))
    const local=placement(t)
    const fixed=(q:typeof b)=>{
      const tip=-q.strike*(1-ease(t,q.t,q.t+rollFrames))
      return shoe(rock({under:local.local(q.pad),yaw:wrapAngle(q.yaw-local.yaw)},tip),false)
    }
    const feet={...entry.feet,[a!.side]:fixed(a!)}
    if(t>=land)feet[b.side]=fixed(b)
    // Resolve in the final support frame. Changing the pivot to the
    // midpoint of the prints must never change the world-space root.
    const u=ease(t,at,land)
    const incoming=place.local(entry.place.world(entry.root))
    const z=cue(t,[at,place.local(first.place.world(first.root))[2]],[land,-.15],[land+5,.221],[land+17,-.018],[land+26,0])
    const stand:V=[weight.lateral+cue(t,[at,k*.179],[land-4,k*.18],[land+6,-k*.156],[land+18,k*.042],[land+26,0]),
      weight.height+cue(t,[at,0],[at+4,-.281],[land-2,-.128],[land+4,-.245],[land+14,.011],[land+24,0]),z+weight.advance]
    const root=local.local(place.world(mix(incoming,stand,u)))
    const mixOut=ease(t,at-1,settled+1)
    const phase=entry.phase+cue(t,[land,0],[land+7,.28],[land+16,.18],[land+22,.21])
    const wave=(lag=0)=>run.steps[0]!.sideSign*Math.cos((phase+lag)*Math.PI)*(1-mixOut)
    return {...entry,t,feet,phase,place:local,root,wave,s:lerp(entry.s,front,u),lane:lerp(entry.lane,lane,u)}
  }
  return {sample,at,land,flatAt,settled,place,front,lane,first,second}
}
