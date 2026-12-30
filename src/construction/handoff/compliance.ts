/** Quasi-static loading plus a small damped give at the wrists. Use the
 * moment arm of the actual prop about its two contact patches. When a
 * character yields, rotate the key and BOTH hands about the same pivot.
 * This is an animation control, not a free rigid-body integrator. */
import {add,sub,mix,mul,clamp,lerp,O} from '../space'
import {type Hold,keyBalance} from './load'
import {spin,apply} from './geometry'
import {articulate,type Character} from './hand'
import {held,holding,receiving,gap} from './grip'
type Cue=Pick<Hold,'center'|'turn'|'share'|'closure'|'release'>
function patch(actor:Character){
  const hand=articulate(actor,held(actor))
  const names=actor==='oru'?holding:receiving
  return mul(names.reduce((p,n)=>add(p,gap(hand,n).point),O),1/names.length)
}
const give=patch('oru'),take=patch('ama')
type Tuning={fps:number,count:number,glove?:number,bare?:number,compliance?:number,
  frequency?:number,damping?:number,roll?:number}
export function weightTrack(score:(t:number)=>Cue,tuning:Tuning){
  const {fps,count,glove=.034,bare=.120,compliance=1,frequency=2.08,damping=.49,roll=12}=tuning
  if(!Number.isInteger(count)||count<1||count>100000||![fps,glove,bare,compliance,frequency,damping,roll].every(Number.isFinite)||
     fps<1||frequency<=0||damping<=0||damping>2||frequency>fps||Math.min(glove,bare,compliance)<0)
    throw Error('Check the frame count, rate and wrist settings.')
  const measure=(q:Cue)=>{
    const pivot=mix(give,take,q.share)
    const r=apply(spin(q.turn),sub(keyBalance,pivot))
    const drop=lerp(glove,bare,q.share)*compliance
    return {pivot,drop,angle:-r[0]*roll*compliance}
  }
  const start=measure(score(1))
  const omega=2*Math.PI*frequency
  const steps=Math.max(4,Math.ceil(omega*9/fps)),dt=1/(fps*steps)
  let drop=start.drop,angle=start.angle,vy=0,va=0
  const samples=[{drop,angle}]
  for(let i=1;i<=(count-1)*steps;i++){
    const target=measure(score(i/steps+1))
    vy+=((target.drop-drop)*omega-2*damping*vy)*omega*dt
    va+=((target.angle-angle)*omega-2*damping*va)*omega*dt
    drop+=vy*dt
    angle+=va*dt
    samples.push({drop,angle})
  }
  // Keep subframes deterministic. Scrubbing and export use the same
  // response, even if the browser asks for frames in reverse order.
  return (t:number)=>{
    if(!Number.isFinite(t))throw Error('Use a finite frame number.')
    const time=clamp(t,1,count),q=score(time),goal=measure(q)
    const k=(time-1)*steps,i=Math.floor(k),a=samples[i]!,b=samples[i+1]??a
    const drop=lerp(a.drop,b.drop,k-i),angle=lerp(a.angle,b.angle,k-i)
    const turn=add(q.turn,[0,0,angle])
    const world=add(q.center,apply(spin(q.turn),goal.pivot))
    const center=add(sub(world,apply(spin(turn),goal.pivot)),[0,-drop,0])
    return {...q,turn,center,drop,angle,pivot:goal.pivot,lever:apply(spin(turn),sub(keyBalance,goal.pivot))[0]}
  }
}
