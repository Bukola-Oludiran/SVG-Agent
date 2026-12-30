/** A wave is only a wave if the forearm carries through. Stop the first one. */
import {tracking} from '../../../src/construction/travel/course.ts'
import {type V,type FaceKey,at,blink,mix,motion,ease} from '../station/company.mts'

const amaFace:FaceKey[]=[
  [219,'alarm',.459,.214],[264,'smile',.822,.411],[305,'smile',.619,.187],
  [342,'smile',.818,.28],[366,'smile',.761,.351],[391,'question',.54,.104],[421,'smile',.468,.149]]
const oruFace:FaceKey[]=[
  [219,'smile',.849,.395],[277,'smile',.926,.504],[336,'smile',.647,.211],
  [358,'hush',.422,.12],[402,'smile',.728,.193],[421,'smile',.52,.17]]

export function departing(t:number){
  const c=at(t)
  const far:V=[c([219,3],[301,13],[359,18],[421,9]),c([219,12],[293,15],[347,18],[421,13]),18]
  const focus=mix(far,[1.74,4.788,2.05],ease(t,339,373))
  const decision={keys:oruFace,time:t,focus,blink:blink(t,289,355),
    breath:c([219,.28],[245,-.188],[274,.792],[313,-.32],[355,.49],[392,-.285],[421,0]),
    curl:c([219,.32],[315,.27],[421,.245])}
  const listen={keys:amaFace,time:t,focus:far,blink:blink(t,247,322,384)}
  return {decision,listen}
}

export function railView(t:number){
  const u=ease(t,195,321)
  return tracking([-.42-.19*u,3.823+.111*u,.24],-18-6*u,5.52-7.4*u,37,
    19.82-3.87*u,-3.37+3.91*u)
}

export function watchView(t:number){
  const u=ease(t,279,426)
  return tracking([-1.68-.101*u,6.441+.119*u,-.426],8-13*u,2.18-3.33*u,17.96,
    3.716-.374*u,-1.82+1.83*u)
}

export function oruHead(t:number):V{
  const c=at(t)
  const turn=c([219,16],[265,32],[317,29],[338,32],[381,16],[421,13])
  const nod=c([219,-8],[248,-14],[279,-11],[348,-17],[374,13],[390,6],[421,9])
  const roll=c([219,-7],[285,4],[341,8],[357,3],[385,-4],[421,-2])
  return [turn-10,nod,roll]
}

export function amaHead(t:number):V{
  const c=at(t)
  const turn=c([219,-12],[273,4],[307,7],[337,13],[376,22],[421,11])
  const nod=c([219,-6],[244,-4],[277,-11],[332,-10],[367,-17],[393,-13],[421,-7])
  return [turn,nod,c([219,0],[266,-7],[354,-3],[397,6],[421,4])+1.52*Math.sin(.089*t)]
}

export const liftHand=(t:number)=>motion(t,[
  [219,9,74,.177,-1.312,32,.252],[266,16,85,.19,-1.365,24,.166],
  [296,7,73,.178,-1.142,14,.379],[310,21,89,.146,-1.34,14,.27],
  [338,54,92,.214,-.629,39,.06],[354,68,98,.299,-.417,54,.022],
  [366,65,102,.279,-.441,49,.034],[382,58,97,.242,-.426,35,.082],
  [402,34,97,.205,-.566,31,.075],[421,29,92,.21,-.621,31,.064]])

export const balance=(t:number)=>motion(t,[
  [219,1,41,.244,-.09,7,.217],[242,-9,44,.436,.147,17,.207],
  [267,3,59,.409,.051,7,.241],[290,-6,38,.26,.053,12,.23],
  [310,-10,43,.216,.012,19,.24],[364,1,57,.336,-.037,19,.243],[421,8,67,.275,-.176,23,.17]])

export const offHand=(t:number)=>motion(t,[
  [219,-9,24,.248,.118,7,.386],[240,-12,39,.326,.107,17,.329],
  [288,-6,23,.217,.077,9,.337],[324,-10,25,.262,.051,13,.372],
  [383,-7,36,.28,.067,17,.352],[421,-4,57,.357,.136,13,.29]])
