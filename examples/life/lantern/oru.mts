/** Counterpose starts at the feet. The action spacing is common up
 * to impact. Only the heavier payload pulls her off the first mark. */
import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
import {add,turn,Y,sub} from '../../../src/construction/space.ts'
import {type Walk,plant,stride} from '../../../src/construction/performance/feet.ts'
import {gesture,relax,within} from '../../../src/construction/performance/actions.ts'
import {spin,apply,change} from '../../../src/construction/handoff/geometry.ts'
import {workingElbow} from '../../../src/construction/winding/reach.ts'
import {cradle,bear} from '../../../src/construction/lantern/grip.ts'
import {block,type Body,placement,loose,at,ease,pulse,motion} from '../station/company.mts'
import {type Lamp,type Load,gust,heading} from './motion.mts'
import {contact} from './shots.mts'

export const recovery=[529,533,543,548] as [number,number,number,number]
export function marks(load:Load):Walk{
  return {
    left:{start:plant(.52,.066,22),steps:load==='heavy'?[
      stride(plant(1.572,.712,29),recovery,.405,16,9,.092)
    ]:[]},
    right:{start:plant(-.563,-.242,-9),steps:load==='heavy'?[
      stride(plant(.051,-.128,7),[574,582,596,603],.18,16,7,-.046)
    ]:[]}
  }
}
export function pilot(t:number,load:Load){
  const c=at(t),w=load==='heavy'?1:0
  const breath=Math.sin(.102*t+.27)
  const drive=pulse(t,520,25,13),low=pulse(t,547,16,34)*w
  const shift=pulse(t,541,13,32)*w,stop=pulse(t,551,11,22)*w
  const rise=pulse(t,1082,12,26),bend=pulse(t,952,29,43)
  const relief=pulse(t,1101,17,34)
  const roll=w*c([1,0],[533,0],[540,-9],[544,-13],[556,11],[567,5],[591,8],[622,5],[716,3],[795,4],[886,2],[943,1],[1005,5],[1077,0])
  const x=c([176,-.145],[249,.073],[289,-.091],[336,.035],[379,.139],[425,.068],[461,-.091],
    [492,-.164],[512,-.054],[523,.047],[529,.077],
    [540,w?.62:.103],[549,w?.853:.036],[566,w?.634:-.039],[593,w?.947:.053],[616,w?.926:.008],
    [682,w?.795:.06],[745,w?.762:.028],[814,w?.651:.033],[898,w?.765:.027],
    [957,w?.894:.127],[1015,w?.937:.2],[1060,w?.866:.22],[1087,w?.755:.19],[1118,w?.946:.22],[1228,w?.704:.12])
  const z=c([176,-.062],[257,.099],[327,-.096],[377,.042],[459,.12],[498,-.088],
    [522,.02],[529,.071],[544,w?.476:.122],[563,w?.24:-.047],[586,w?.43:.078],
    [630,w?.361:.019],[679,w?.48:.073],[736,w?.41:.032],[847,w?.368:.118],
    [919,w?.424:.091],[948,w?.312:.122],[1002,w?.384:.149],[1098,w?.54:.201],[1216,w?.321:.018])
  const yaw=c([172,24],[247,5],[295,19],[351,28],[425,16],[498,23],[532,5],[555,23],[589,19],
    [691,16],[770,12],[835,4],[870,1],[928,14],[986,18],[1055,12],[1113,26],[1213,17])
  const height=c([170,3.712],[258,3.643],[321,3.716],[374,3.677],[412,3.642],[477,3.716],[504,3.5],
    [521,3.694],[529,3.696],[537,w?3.252:3.615],[546,w?2.763:3.633],[557,w?3.08:3.679],
    [567,w?2.973:3.651],[586,w?3.405:3.687],[601,w?3.349:3.641],[633,w?3.484:3.671],
    [697,w?3.524:3.652],[741,w?3.496:3.659],[863,w?3.55:3.681],[915,3.502],
    [953,2.998],[980,3.43],[1013,3.646],[1056,3.55],[1083,3.703],[1100,3.379],[1132,3.649],[1180,3.563],[1230,3.696])
  const chest=c([164,8],[263,-26],[325,3],[410,-8],[509,-1],[528,-13],[543,-6],
    [578,-16],[628,-10],[718,-23],[850,-25],[926,-13],[995,-11],[1064,-16],[1088,-8],[1156,-12],[1222,-4])
  const lean=c([161,-1],[246,2],[287,-4],[422,2],[488,7],[521,3],[530,5],[541,w?19:3],
    [555,w?11:1],[574,w?8:-2],[618,7],[701,11],[749,9],[829,4],[894,7],[935,6],[949,14],[987,-3],[1032,-5],
    [1070,-4],[1084,-11],[1104,3],[1150,-3],[1222,-6])
  const bank=c([180,-5],[255,7],[313,-3],[390,-4],[465,3],[504,6],[523,-9],[531,-7],[547,-1],[865,2],[954,-4],[1006,1],[1074,-3],[1094,6],[1161,-6],[1230,2])
  const facing=c([180,5],[216,19],[249,-23],[275,-53],[286,-46],[315,48],[329,40],
    [389,39],[460,42],[516,51],[531,47],[546,w?46:41],[561,54],[585,47],[605,53],
    [672,45],[730,48],[757,42],[793,50],[819,38],[841,-44],[853,-41],[884,-49],[900,-36],[932,39],
    [960,48],[1004,42],[1060,47],[1080,42],[1121,45],[1150,31],[1186,16],[1235,32])
  const nod=c([179,-14],[229,-9],[265,2],[275,-5],[288,1],[315,-21],[353,-12],[436,-8],[451,-16],
    [486,-19],[522,-19],[530,-6],[545,w?34:13],[553,w?29:12],[569,19],[603,w?21:15],[680,17],[717,21],[781,23],
    [822,20],[841,2],[862,4],[888,-9],[908,-4],[936,19],[975,23],[1018,6],[1064,12],[1102,-17],[1126,-9],[1175,-28],[1230,-22])
  const tipped=bank*.63+roll*.533+2.65*breath+4*stop+6*pulse(t,273,17,29)-5*pulse(t,889,19,28)
  const air=.332+.14*Math.sin(t*.134)+.4*gust(t-5)+.185*rise
  return block({who:'oru',t,walk:marks(load),place:placement([x,0,z],yaw),height:height+breath*.012,
    pelvis:[0,2+4*low+3*bend,1+.57*breath+2.45*shift-2*drive-3.21*stop],
    ribs:[chest,lean,bank+roll+.86*breath],head:[facing-yaw,nod+1.88*breath,tipped],
    flutter:.44*breath+.67*gust(t-7)-.21*relief,phase:1.37+t*.129,air})
}

function workingHand(p:Body,l:Lamp,load:Load){
  const {t,bar,closing}=l,job=p.stance.job,c=at(t),w=load==='heavy'
  const a=c([478,13],[501,16],[508,20],[516,48],[522,54],[525,26],[527,13],[528,10],[531,w?-13:6],
    [537,w?-22:31],[544,w?-7:34],[558,w?8:28],[578,w?4:25],[600,w?13:31],[654,w?18:33],
    [698,23],[754,25],[829,21],[925,27],[959,12],[980,18],[1010,23],[1061,22],[1083,25],
    [1103,18],[1146,21],[1226,21])
  const tilt=spin([0,-a,0])
  const center=t>=contact?bar.center:add([2.383,c([487,4.6],[503,4.536],[516,5.62],[522,6.548],[524,6.755],[526,6.573],[527,6.381],[528,6.135]),1.54],
    spin([heading,0,0]).z,c([468,-1.281],[501,-1.206],[514,-1.354],[520,-1.139],[523,-.776],[525,-.395],[527,-.091],[528,0]))
  const hand=within({center,basis:change(tilt,v=>apply(bar.basis,v))},p.place)
  const spec=cradle('oru',hand,closing)
  const step=ease(t,481,519)
  const free=motion(t,[
    [159,-3,52,.242,.04,9,.33],[222,14,69,.258,-.09,18,.31],[271,-4,61,.203,.13,13,.292],
    [322,9,92,.27,-.3,37,.22],[409,16,83,.329,-.088,14,.293],[457,10,73,.215,.035,12,.23],
    [486,-2,52,.318,.163,11,.289],[507,3,80,.441,.26,4,.159],[519,24,81,.53,.24,-7,.14]])
  if(step<=0)return gesture(job,'left',free)
  const reach={spec,wrist:spec.wrist,basis:spec.basis}
  const active=step<1?relax(gesture(job,'left',free),reach,step,[.157,.071,.204]):reach
  const pole=workingElbow(job,{wrist:active.wrist,frame:active.basis,hand:active})
  // Lead the high lift with the elbow. Carry the forearm behind the
  // pane, then let it fold back down after the calf has gone.
  const sail=c([965,0],[993,24],[1023,52],[1055,59],[1072,67],[1085,47],[1098,71],
    [1138,75],[1156,63],[1185,25],[1211,0])
  const {joint}=shoulderPivot(job.pose,'left').at(active.wrist,'follow')
  const out=add(joint,turn(sub(pole,joint),sub(active.wrist,joint),sail))
  return {spec:active.spec,pole:out}
}
export function catchLamp(p:Body,l:Lamp,load:Load){
  const {t,bar,force,effort,closing}=l,w=load==='heavy'
  const counter=motion(t,[
    [163,-4,29,.321,.018,5,.276],[249,-14,47,.27,.128,14,.396],[313,-3,67,.31,-.028,13,.401],
    [399,17,81,.312,-.102,32,.338],[480,0,52,.253,.045,24,.33],[507,19,81,.291,-.058,22,.319],
    [527,-16,53,.433,.071,13,.249],[534,-24,39,.591,.193,2,.219],
    [547,w?-44:-9,w?29:59,w?1.592:.39,w?1.117:.021,-27,w?.04:.307],
    [558,w?-32:-8,w?41:50,w?1.223:.28,w?.852:.04,-21,.116],[583,-14,47,.544,.235,4,.217],
    [613,-4,54,.416,.145,24,.318],[692,11,84,.324,-.216,39,.216],[761,9,84,.287,-.21,43,.277],
    [834,-5,72,.295,-.13,18,.38],[894,2,53,.233,.07,17,.471],[936,13,48,.34,.081,7,.48],
    [961,-18,44,.517,.181,-3,.47],[992,-31,35,.717,.564,-14,.37],[1069,-17,49,.443,.256,4,.324],
    [1088,26,93,.447,.13,41,.123],[1113,-8,65,.353,.087,23,.196],[1156,7,82,.396,-.199,54,.228],[1215,12,92,.286,-.176,38,.201]])
  const a=loose(p,workingHand(p,l,load),counter)
  if(t>=contact){
    const arm=a.left.seat
    bear(arm,within(bar,p.place),closing,turn(force,Y,-p.place.yaw),effort)
    a.grip.center=p.place.local(l.bar.center);a.grip.mass=p.place.local(l.center)
  }
  return a
}
