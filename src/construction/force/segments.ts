/** Two dimensionless limb measurements. Keep the actor's total reach
 * and stance. These shares are independent of cross-section and mass. */
import {z} from 'zod'
import {dist,vec,type V} from '../space'

const fraction=z.number().finite().gt(0).lt(1)
export const segmentSpec=z.object({
  forearmShare:fraction.optional(),shinShare:fraction.optional(),
}).strict().refine(p=>p.forearmShare!==undefined||p.shinShare!==undefined,
  'Supply a forearm or shin share.')
export type Segments=z.output<typeof segmentSpec>
export function segmentLengths(s:{heads:number,footSize:number,segments?:Segments}){
  const a=s.segments?.forearmShare,b=s.segments?.shinShare
  const arm=s.heads*.327,leg=s.heads/2-.255*s.footSize
  return {
    upperArm:a===undefined?s.heads*.178:arm*(1-a),
    forearm:a===undefined?s.heads*.149:arm*a,
    thigh:b===undefined?leg*.51:leg*(1-b),
    shin:b===undefined?leg*.49:leg*b,
  }
}
export function measureSegments(points:{shoulder:V,elbow:V,wrist:V,hip:V,knee:V,ankle:V}){
  const share=(a:V,b:V,c:V)=>{
    const first=dist(vec.parse(a),vec.parse(b)),second=dist(b,vec.parse(c))
    if(Math.min(first,second)<=1e-9)throw Error('Two reference joints coincide.')
    return second/(first+second)
  }
  return {
    forearmShare:share(points.shoulder,points.elbow,points.wrist),
    shinShare:share(points.hip,points.knee,points.ankle),
  }
}
/** Read the default rest landmarks of an MPFB standard rig. Each bone
 * named 01 and 02 is part of one anatomical link. Skip intermediate
 * twist joints. Never add up curved bone chains or use projected lengths. */
export function measureMPFB(raw:unknown){
  const rig=z.record(z.unknown()).parse(raw)
  function measure(side:'L'|'R'){
    const point=(bone:string,anchor:string)=>{
      const key=bone+'.'+side
      const id='joint-'+side.toLowerCase()+'-'+anchor
      const parsed=z.object({head:z.object({strategy:z.literal('CUBE'),cube_name:z.literal(id),default_position:vec})}).safeParse(rig[key])
      if(!parsed.success)throw Error('Expected MPFB standard rig rest landmark '+id+' at '+key+'.')
      return parsed.data.head.default_position
    }
    return measureSegments({
      shoulder:point('upperarm01','shoulder'),elbow:point('lowerarm01','elbow'),wrist:point('wrist','hand'),
      hip:point('upperleg01','upper-leg'),knee:point('lowerleg01','knee'),ankle:point('foot','ankle'),
    })
  }
  const a=measure('L'),b=measure('R')
  return {forearmShare:(a.forearmShare+b.forearmShare)/2,shinShare:(a.shinShare+b.shinShare)/2}
}
