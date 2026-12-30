/** A turn uses independent cumulative rotation fractions for each axis.
 * Data columns are X, Y, Z. The drawing API accepts yaw, pitch, roll. */
import {type V,O,add,sub,mul,rotate,mix,clamp,rad} from '../space'
import type {Basis} from './model'

/** Invert the engine's roll, pitch, yaw sequence in an orthogonal frame.
 * At the pitch pole, absorb the remaining spin into yaw. */
export function basisAngles({x,y,z}:Basis):V{
  const pitch=Math.asin(clamp(-z[1],-1,1))
  const pole=Math.abs(Math.cos(pitch))<1e-8
  const yaw=pole?Math.atan2(-x[2],x[0]):Math.atan2(z[0],z[2])
  const roll=pole?0:Math.atan2(x[1],y[1])
  return [yaw/rad,pitch/rad,roll/rad]
}
import data from './neck-motion.json' with {type:'json'}
export function linkTurn([yaw,pitch,roll]:V,index:number):V{
  const row=data.share[index]!
  return [yaw*row[1]!,pitch*row[0]!,roll*row[2]!]
}

/** A constructed figure has no observation card. Use the symmetric rest
 * proportions of the training population, scaled by the artist's neck
 * length. The uppermost frame belongs to the skull. */
export function neckTurn(turn:V,scale:number){
  const links=data.links.map(a=>mul(a as V,scale))
  const before=[O],after=[O],delta=[O],angles=[O]
  for(const [i,p]of links.entries()){
    const spin=linkTurn(turn,i)
    before.push(add(before[i]!,p))
    after.push(add(after[i]!,rotate(p,spin)))
    delta.push(sub(after[i+1]!,before[i+1]!))
    angles.push(spin)
  }
  const top=before[3]!
  const travel=delta[3]!
  const local=(t:number)=>{
    // t is height through the three rig links. Interpolate displacement
    // separately from orientation to retain the authored rest profile.
    if(t<=0)return {shift:O,turn:O}
    if(t>=1)return {shift:travel,turn}
    const y=t*top[1]
    const i=y<before[1]![1]?0:y<before[2]![1]?1:2
    const u=clamp((y-before[i]![1])/links[i]![1])
    const smooth=u*u*(3-2*u)
    const a=mix(angles[i]!,angles[i+1]!,smooth)
    const end=clamp((t-.81)/.19)
    return {shift:mix(delta[i]!,delta[i+1]!,u),turn:mix(a,turn,end*end*(3-2*end))}
  }
  return {top,travel,local,after}
}
