import {type V,dot,rad,clamp} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {reverse} from '../../../src/construction/handoff/geometry.ts'
import {floor} from './motion.mts'
import {at} from '../station/company.mts'

/** Aim in deck coordinates. Stabilise the horizon in the outside
 * world. Use the identical rigid frame for heel, toe and railing. */
export function gimbal(t:number,aim:V,yaw:number,pitch:number,distance:number,width:number,roll=0){
  const base=camera(yaw,pitch),deck=floor(t)
  const eye=reverse(deck.basis,base.eye),right=reverse(deck.basis,base.x)
  const a=Math.atan2(eye[0],eye[2])/rad,e=Math.asin(clamp(eye[1],-1,1))/rad
  const local=camera(a,e)
  const r=Math.atan2(dot(right,local.y),dot(right,local.x))/rad
  return tracking(aim,a,e,distance,width,r+roll)
}
export function angle(t:number,id:'aisle'|'wing'){
  return id==='aisle'?gimbal(t,[.473,3.828,.481],-14,4,27,15.85)
    :gimbal(t,[.49,3.659,.413],151,9.1,29,15.82)
}
export function actionCam(t:number){
  const c=at(t)
  return gimbal(t,[c([494,-.274],[528,-.21],[550,.31],[623,.179]),c([494,3.881],[529,3.859],[549,3.667],[629,3.707]),.378],
    c([494,-9],[581,-18],[636,-22]),c([494,3],[545,4],[624,2]),28,
    c([494,17.305],[530,16.194],[551,15.823],[618,15.83],[637,15.713]))
}

import {add,mix,sub} from '../../../src/construction/space.ts'
import type {Frame,Take} from './score.mts'
import {ease} from '../station/company.mts'
import {shot} from './shots.mts'

export function photograph(f:Frame,take:Take={}){
  const {t,oru,ama,lamp:l}=f,c=at(t),test=take.performance
  const both=mix(ama.eye,oru.eye,.515)
  const shelf=[2.38,6.157,1.54] as V
  if(test==='wing'||test==='aisle')return {cam:angle(t,test),pair:false,show:true,test:true}
  const [a,s]=shot(t)
  function camera(){
    switch(s){
      case 'spectacles':{
        const u=ease(t,213,248)
        return gimbal(t,add(ama.eye,[.287+.209*u,.026-.08*u,.075]),c([187,-13],[230,11],[261,17]),2.1,19,
          c([187,3.609],[225,2.647],[261,3.455]))
      }
      case 'signal':
        return gimbal(t,[-.668+c([262,-.406],[348,.311]),5.942,.129],c([262,2],[351,-10]),-3.6,25,c([262,9.91],[320,10.781],[351,10.4]))
      case 'glass':{
        const u=ease(t,353,392)
        return gimbal(t,add(shelf,[.454*(1-u),.397-.286*u,0]),c([352,-17],[442,-6]),-6.1,23,c([352,3.946],[379,2.934],[404,2.714],[442,3.394]))
      }
      case 'spring':
        return gimbal(t,mix(add(oru.eye,[.19,.071,.169]),shelf,.268),c([443,20],[492,4]),-7.6,21,c([443,3.544],[468,3.145],[493,5.357]))
      case 'catch':return actionCam(t)
      case 'palm':{
        const u=ease(t,664,706)
        return gimbal(t,mix(add(l.bar.center,[-.215,-.076,.026]),l.center,.026+.761*u),
          c([637,-9],[704,-4]),c([637,5],[704,-1]),25,c([637,3.145],[663,2.452],[704,3.61]))
      }
      case 'secret':
        return gimbal(t,add(l.center,[c([705,.059],[754,0],[804,.041]),.039,.06]),c([705,14],[804,31]),c([705,-3.1],[804,4]),29,
          c([705,2.853],[733,2.309],[766,1.863],[804,2.093]))
      case 'answer':{
        const dx=sub(oru.eye,ama.eye)
        return gimbal(t,add(add(both,dx,c([805,-.038],[847,-.082],[886,-.056],[919,.366])),[.137,-.209,0]),
          c([805,10],[865,2],[927,-9]),c([805,3],[861,1.76],[927,-2.6]),23,
          c([805,6.94],[858,6.554],[885,7.061],[927,4.984]))
      }
      case 'lift':{
        const u=ease(t,939,1039)
        return gimbal(t,[.204+1.442*u,3.848+2.114*u,.313+.598*u],
          c([928,-15],[993,-23],[1053,-10]),c([928,5],[982,0],[1053,-7.5]),27-6*u,
          c([928,16.144],[958,15.987],[993,10.467],[1053,6.281]))
      }
      case 'breach':{
        const u=ease(t,1074,1143)
        return gimbal(t,add(l.center,[.313+4.238*u,.122+2.742*u,1.224*u]),c([1054,-14],[1089,-19],[1143,-22]),-5.3-8.1*u,
          25-3*u,c([1054,3.11],[1070,2.962],[1097,5.824],[1143,6.092]))
      }
      case 'breath':{
        const u=ease(t,1144,1228)
        return gimbal(t,add(mix(oru.eye,ama.eye,.051+.384*u),[.057,-.118-.127*u,.079]),
          c([a,-12],[1227,-15]),c([a,-1.3],[1230,-8.45]),22,c([a,3.782],[1186,8.366],[1230,10.49]))
      }
      default:throw Error('No deck in '+s)
    }
  }
  return {cam:camera(),pair:['signal','catch','answer','lift','breath','spectacles'].includes(s),
    show:s!=='spectacles',test:false}
}
