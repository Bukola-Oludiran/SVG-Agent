/** A second basis covers the throat, nape and underside of the skull.
 * The origin is joint-neck. Every vertex has at most eight weights.
 * Only the extra distances to the eye are specific to this fit. */
import {dist} from '../space'
import {decode,fitBasis,measures,type BindShape} from './bind'
import type {LifeCues} from './cues'
import model from './neck-shape.json' with {type:'json'}
let data:ReturnType<typeof decode>|undefined
export const neckTopology=()=>data??=decode(model)
export const neckDrivers:readonly string[]=model.bones
export const markers=model.markers
const cache=new Map<string,BindShape>()
export function neckMeasurements(pose:LifeCues){
  const p=pose.points
  const x=[...measures(pose),dist(p.leftEye!,p.head!),dist(p.leftEye!,p.top!)]
  return x.slice(0,model.mean.length)
}
export function fitNeckMeasurements(values:readonly number[]):BindShape{
  return fitBasis(values,model,neckTopology(),cache,'neck')
}
export function neckBind(pose:LifeCues){
  return fitNeckMeasurements(neckMeasurements(pose))
}
