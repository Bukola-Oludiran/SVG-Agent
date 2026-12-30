/** A pose planning aid. Fractions are artistic mass cues. This reports
 * projected balance, not measured ground forces or medical data. */
import {type V,add,mix,mul,dot,sub,O,Y} from '../space'
import {type WorkingPose} from './reach'
import {type Foot,type Legs} from './step'
export function massCue({v,grip}:WorkingPose){
  const {pelvis,get}=v
  let center:V=O,weight=0
  function put(mass:number,at:V){weight+=mass;center=add(center,at,mass)}
  put(.18,pelvis)
  put(.286,mix(get('waist'),get('chest'),.721))
  put(.085,mix(get('top'),get('chin')))
  for(const side of ['left','right'] as const){
    const leg=v.limb(side,'Leg'),arm=v.limb(side,'Arm')
    put(.116,mix(leg.a,leg.b,.43))
    put(.044,mix(leg.b,leg.c,.46))
    put(.014,mix(leg.c,get(side+'Toe'),.34))
    put(.029,mix(arm.a,arm.b,.44))
    put(.016,mix(arm.b,arm.c,.435))
    put(.006,mix(arm.c,get(side+'Middle'),.86))
  }
  put(.007*(1-grip.bearing),grip.mass)
  return mul(center,1/weight)
}
export type FootLoad={weight:number,toe:number,heel:number,center:V}
export function bearing(boot:Foot,weight:number,front:number):FootLoad{
  if(!(weight>=0&&weight<=1&&front>=0&&front<=1))throw Error('Check the bearing shares')
  if(boot.ground==='air'&&weight>0)throw Error('Cannot put weight on a boot in flight')
  const fraction=boot.ground==='toe'?1:boot.ground==='heel'?0:front
  return {weight,toe:weight*fraction,heel:weight*(1-fraction),center:mix(boot.heel,boot.toe,fraction)}
}
export function supportCues(q:WorkingPose,feet:Legs,stool:V,sit:number,left:number,roll:[number,number],rest?:{center:V,weight:number}){
  const mass=massCue(q)
  const ground=1-sit-(rest?.weight??0)
  if(ground<0||sit<0||left<0||left>1)throw Error('Check seat, hand and foot support')
  const feetLeft=bearing(feet.left,ground*left,roll[0])
  const feetRight=bearing(feet.right,ground*(1-left),roll[1])
  const total=feetLeft.weight+feetRight.weight+sit+(rest?.weight??0)
  const center=add(add(add(mul(stool,sit),feetLeft.center,feetLeft.weight),feetRight.center,feetRight.weight),rest?.center??O,rest?.weight??0)
  const delta=sub(mass,center)
  return {left:feetLeft,right:feetRight,sit,rest:rest?.weight??0,total,center,mass,offset:add(delta,Y,-dot(Y,delta))}
}
