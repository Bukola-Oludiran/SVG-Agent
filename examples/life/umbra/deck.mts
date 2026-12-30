/** Oru keeps the lamp. Ama traces the direction to the signal. */
import {type V,at,cast,block,motion,placement,loose,ease,pulse,blink,
  type Walk,type FaceKey,type Body} from '../station/company.mts'
import {gesture} from '../../../src/construction/performance/actions.ts'
import {type Joint,type HandSpec} from '../../../src/construction/handoff/hand.ts'
import {lerp} from '../../../src/construction/space.ts'
import {plant} from '../../../src/construction/performance/feet.ts'
import {add} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {carry,lantern,power} from './load.mts'

const positions=(a:V,b:V):Walk=>({left:{start:plant(...a),steps:[]},right:{start:plant(...b),steps:[]}})
const feet={oru:positions([1.572,.712,29],[.051,-.128,7]),ama:positions([-2.12,-.579,48],[-3.335,-.839,16])}
export type Passengers=ReturnType<typeof passengers>

export function passengers(t:number){
  const lamp=lantern(t),load='light' as const
  const pilot=stance('oru',t),maker=stance('ama',t)
  const oru=cast(pilot,carry(pilot,lamp,brace(t)),watch(t,pilot,maker.eye))
  const ama=cast(maker,reach(maker,t),watch(t,maker,pilot.eye))
  return {t,load,lamp,oru,ama,camera:lens(t)}
}

function stance(who:'oru'|'ama',t:number){
  const o=who==='oru',walk=feet[who],breath=Math.sin(t*.087+(o?0:1.73))
  const place=o?placement([.709,0,.342],10):placement([-2.763,0,-.769],27)
  const jolt=pulse(t,o?200:203,16,22)-.34*pulse(t,o?219:222,12,19)
  const pull=pulse(t,1521,16,22)-.38*pulse(t,1549,19,18)
  const lift=power(t)
  const height=(o?3.638:3.649)+.029*breath-.163*jolt-.091*pull+.038*lift
  const head=o?pilotHead(t):makerHead(t)
  const ribs:V=[o?-15.7+3.6*lift:6.4+head[0]*.21,2-2.67*lift+6.56*jolt-3.54*pull+1.3*breath,
    (o?1:-3)+3.59*jolt-3*pull+breath]
  return block({who,t,walk,place,height,head,ribs,pelvis:[0,o?1:2,1],
    phase:t*.051,air:.174+.12*jolt+.173*pull,flutter:breath*.16})
}

function pilotHead(t:number):V{
  const k=at(t)
  const yaw=k([180,21],[194,11],[205,24],[239,32],[267,28],[335,27],[360,19],[390,24],[410,34],[437,26],
    [900,12],[924,-51],[943,-56],[971,17],[1003,27],[1032,26],[1486,28],[1515,22],[1545,-59],[1579,-56])
  const pitch=k([180,-11],[199,13],[216,-11],[238,-6],[251,2],[346,13],[382,2],[391,-9],[410,3],
    [434,-9],[900,1],[926,6],[950,-2],[986,9],[1018,-3],[1481,-7],[1521,4],[1549,-4],[1578,5])
  const bank=k([179,-3],[203,7],[221,-5],[267,1],[363,5],[390,-6],[409,3],[434,-6],
    [900,-2],[936,8],[977,2],[1032,-4],[1497,-3],[1524,4],[1565,9])
  return [yaw,pitch,bank]
}

function makerHead(t:number):V{
  const k=at(t)
  const yaw=k([180,11],[203,2],[221,17],[250,26],[294,18],[359,7],[428,26],
    [886,-27],[916,5],[935,23],[991,11],[1023,6],[1496,4],[1523,18],[1541,32],[1578,29])
  const pitch=k([181,-9],[204,14],[224,-6],[244,-4],[256,1],[355,-8],[412,5],[441,-4],
    [904,-6],[941,-3],[971,-10],[1009,-5],[1497,-9],[1520,4],[1543,-3],[1578,1])
  return [yaw,pitch,3.7*Math.cos(t*.071)-4*pulse(t,204,17,22)-3*pulse(t,1524,15,23)]
}

function brace(t:number){
  return motion(t,[[179,13,48,.236,.134,15,.214],[204,34,53,.47,.09,29,.097],
    [227,9,70,.521,-.32,17,.362],[255,18,91,.432,-.187,8,.421],
    [349,17,69,.46,-.26,15,.43],[391,-9,44,.387,.076,5,.298],[436,-8,47,.264,.26,8,.299],
    [909,18,66,.172,-.29,9,.338],[951,13,79,.218,-.292,11,.181],[1001,-9,48,.374,.101,12,.264],
    [1494,11,78,.234,-.196,9,.312],[1520,21,99,.384,-.122,32,.047],[1567,13,84,.341,-.073,17,.14]])
}

function reach(p:Body,t:number){
  const point=motion(t,[[178,9,89,.336,-.244,16,.321],[206,23,89,.239,-.771,14,.123],
    [232,21,84,.227,-.131,19,.41],[359,9,62,.348,-.101,21,.337],[443,8,56,.278,.085,16,.231],
    [897,24,105,.376,-.18,26,.23],[926,35,92,.314,-.221,14,.17],[954,49,112,.347,-.261,67,.042],
    [984,55,102,.361,-.274,69,.051],[1027,34,71,.193,-.238,7,.261],
    [1510,19,93,.236,-.195,5,.289],[1538,41,95,.291,-.113,21,.115],[1570,52,80,.234,-.061,16,.038]])
  const balance=motion(t,[[182,-6,49,.376,.143,7,.29],[206,-33,43,.527,.157,3,.076],
    [249,-11,59,.337,.113,6,.29],[915,7,62,.325,.072,8,.199],[969,-11,68,.412,-.132,15,.272],
    [1020,8,69,.321,-.137,18,.241],[1521,-7,53,.359,.093,12,.117],[1561,12,79,.344,-.126,8,.146]])
  const pose=gesture(p.stance.job,'left',point)
  const count=ease(t,926,943)*(1-ease(t,978,1009))
  const spec=oneFinger(pose.spec,count)
  return loose(p,{spec,pole:pose.pole},balance)
}

function oneFinger(hand:HandSpec,count:number){
  if(!count)return hand
  const shape:HandSpec['fingers']=[[6,2,4,2],[0,51,84,36],[-3,62,88,43],[-7,65,81,45]]
  const turn=(a:Joint,b:Joint)=>a.map((value,j)=>lerp(value,b[j]!,count)) as Joint
  const fingers=hand.fingers.map((a,i)=>turn(a,shape[i]!)) as HandSpec['fingers']
  return {...hand,fingers,thumb:turn(hand.thumb,[43,43,29,18]),cup:lerp(hand.cup,.349,count)}
}

const girl:FaceKey[]=[
  [181,'smile',.82,.215],[198,'alarm',.914,.498],[216,'worry',.76,.258],[240,'hush',.883,.053],
  [265,'question',.641,.173],[348,'hush',.726,.038],[376,'wry',.791,.156],[390,'smile',.812,.31],
  [413,'question',.611,.144],[442,'hush',.913,.193],[902,'worry',.741,.113],[931,'question',.781,.171],
  [953,'smile',.743,.257],[980,'hush',.699,.037],[1027,'wry',.932,.127],
  [1491,'alarm',.636,.364],[1523,'question',.728,.196],[1544,'smile',.97,.276],[1576,'smile',.981,.477]]
const friend:FaceKey[]=[
  [180,'smile',.681,.251],[207,'alarm',.992,.54],[237,'worry',.77,.151],[266,'question',.754,.213],
  [344,'worry',.51,.119],[393,'hush',.72,.216],[438,'question',.71,.192],
  [903,'alarm',.674,.241],[933,'smile',.778,.313],[959,'hush',.859,.057],[1016,'wry',.501,.014],
  [1490,'question',.71,.39],[1521,'alarm',.691,.23],[1548,'smile',.86,.175],[1573,'smile',1,.271]]

function watch(t:number,p:Body,other:V){
  const o=p.who==='oru'
  const look=o?(t>=912&&t<944||t>1526):(t>231&&t<380||t>912&&t<934||t>1517)
  const eye:V=[5.38,6.89+.451*Math.sin(t*.061),7.741]
  const focus=p.place.local(look?other:eye)
  const lids=o?blink(t,199,237,361,393,427,921,952,1014,1518,1532):blink(t,203,246,374,415,911,971,1519,1552)
  return {time:t,keys:o?girl:friend,focus,blink:lids,levelGaze:true,eyeTravel:.263,
    drop:3.2*Math.sin(t*.114)+6*pulse(t,209,14,17)}
}

function lens(t:number){
  if(t<265){
    const k=ease(t,181,267)
    return tracking([.13,4.636+.179*k,.421],-10+6*k,2.768-6.437*k,26,11.782-3.116*k,-2+4*pulse(t,201,16,26))
  }
  if(t<445)return tracking([1.808,5.964,1.037],-13+11*ease(t,336,452),-6.423,21,6.629,-2.341)
  if(t<1033){
    const k=ease(t,942,1021)
    return tracking([-.786+1.18*k,5.976-.797*k,.24],-9+7*k,2.267-6*k,28,6.65+2.896*k,-1.043)
  }
  if(t<=1140)return close(t)
  const k=ease(t,1487,1581)
  return tracking([-.902-.139*k,6.343,.02],-12+6*k,-3.85,26,6.332-.34*k,1.93-1.56*k)
}

function close(t:number){
  const u=ease(t,1003,1170),span=5.59-.474*u
  const cam=tracking([2.546,5.26,1.78],124+23*u,1+3*u,15.2,span,1.7-3*u)
  const aim=add(add(cam.aim,cam.x,-span*(.359+.016*u)),cam.y,span*.068)
  return tracking(aim,cam.azimuth,cam.elevation,cam.distance,span,cam.roll)
}
