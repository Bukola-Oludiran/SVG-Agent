/** A proportion card uses ten measures. The pelvis and head are
 * measured between anchors. Segment lengths and terminal radii are
 * rest data. Neither the frame nor the action label is a feature. */
import {dist,clamp} from '../space'
import type {LifeCues} from './cues'
import weights from './volume.json' with {type:'json'}

export function card(input:LifeCues){
  const p=input.points
  return [dist(p.leftHip!,p.rightHip!),dist(p.top!,p.head!),
    ...input.lengths.leftArm,...input.radii.leftArm,
    ...input.lengths.leftLeg,...input.radii.leftLeg]
}
export type CardModel={limbs:number[][],hips:number[][],waist:number[][],ribs:number[][]}
export function estimate(measures:number[],model:CardModel=weights){
  if(measures.length!==10||!measures.every(Number.isFinite))throw Error('A proportion card needs ten finite numbers.')
  const x=[1,...measures]
  const apply=(rows:number[][])=>rows.map(r=>r.reduce((s,u,i)=>s+u*x[i]!,0))
  return {hips:apply(model.hips),waist:apply(model.waist),ribs:apply(model.ribs),limbs:apply(model.limbs)}
}
export function volume(input:LifeCues){
  const out=estimate(card(input))
  // Allow room outside the adult calibration range but keep a bad
  // marker or an unusual cartoon proportion from inverting a section.
  const section=(p:number[])=>({width:clamp(p[0]!,.34,1.197),depth:clamp(p[1]!,.259,.972)})
  const limb=(i:number,a:number,b:number)=>clamp(out.limbs[i]!,a,b)
  return {hips:section(out.hips),waist:section(out.waist),ribs:section(out.ribs),
    bicep:limb(0,.119,.412),upperArm:limb(1,.104,.369),
    thigh:limb(2,.202,.697),lowerThigh:limb(3,.169,.597)}
}
