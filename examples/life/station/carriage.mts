/** Local coordinates on the observation deck. The feet remain on
 * the carriage floor. The passengers absorb one small jolt together,
 * then notice the new horizon in the order Pip, Oru, Ama and Sena. */
import {plant} from '../../../src/construction/performance/feet.ts'
import {type V,type PlayerId,type Walk,block,placement,pulse,ease,at,motion} from './company.mts'
export function deck(t:number,who:PlayerId){
  const hero=who==='sena',pilot=who==='oru',c=at(t)
  const delay=hero?3:pilot?0:1.73
  const a=t-delay
  const jolt=pulse(a,794,10,11),rise=pulse(a,805,7,18)
  const breath=Math.cos(a*.162)
  const point:V=hero?[.359,0,-1.721]:pilot?[-3.557,0,-.666]:[3.511,0,-.492]
  const direction=hero?3:pilot?38:-38
  const feet=placement(point,direction)
  const pad=(sign:number)=>{
    const [x,,z]=feet.world([sign*(hero?.559:pilot?.498:.616),0,sign*(pilot?.173:-.196)])
    return {start:plant(x,z,direction+sign*10),steps:[]}
  }
  const walk:Walk={left:pad(1),right:pad(-1)}
  const h=(hero?4.153:pilot?3.73:3.631)-.121*jolt+.046*rise+.018*breath
  const yaw=hero?c([781,-32],[792,-35],[806,-29],[812,-32],[826,-51],[839,-38],[843,-41]):
    pilot?c([781,63],[791,59],[797,43],[803,16],[813,-18],[825,-31],[842,-22]):
      c([781,-67],[791,-71],[806,-51],[818,-22],[830,-26],[842,-17])
  const look=ease(a,hero?802:pilot?789:798,hero?823:pilot?805:815)
  const bank=(hero?-3:pilot?4:-2)+4*jolt-4*rise+breath
  const facing=direction-9*look+4*rise
  const x=point[0]+.137*jolt-.067*rise+.064*breath-.059*look
  const angle=6+5*jolt-(hero?18:pilot?24:21)*look+3*breath
  return block({who,t,walk,height:h,place:placement([x,0,point[2]+.052*rise],facing),
    pelvis:[0,1.1,bank*-.276],ribs:[-7*look,2.65*jolt-3.1*rise,bank],
    head:[yaw-facing,angle,bank*.891-3*look+3*jolt],phase:8.32+a*.021,air:.21+rise*.165,flutter:.233*breath})
}
export function towardGlass(t:number){
  const left=motion(t,[[781,-9,38,.242,.07,17,.42],[795,2,58,.257,.066,21,.44],[813,-5,64,.274,-.142,34,.22],[841,4,72,.236,-.125,41,.274]])
  const right=motion(t,[[781,1,61,.23,.13,4,.375],[794,-7,72,.27,.048,1,.341],[805,11,96,.253,-.257,13,.195],[823,18,119,.206,-.324,16,.132],[843,12,114,.303,-.217,14,.11]])
  return {left,right}
}
