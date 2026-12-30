import {type V,mix,add} from '../../../src/construction/space.ts'
import {plant} from '../../../src/construction/performance/feet.ts'
import {exchange,perform,within} from '../../../src/construction/performance/actions.ts'
import {at,placement,motion,cast,block,blink,ease,pulse,type Walk,type FaceKey} from '../station/company.mts'
import {recipe} from '../return/score.mts'
import {stroke,marks,port} from './answer.mts'
import type {Page} from './score.mts'

const walk:Walk={left:{start:plant(.644,.175,35),steps:[]},right:{start:plant(-.652,-.163,1),steps:[]}}
const place=placement([0,0,0],16)
const load=exchange(recipe({carrier:'ama'}),86)
const expression:FaceKey[]=[
  [206,'question',.704,.181],[227,'alarm',.85,.44],[253,'hush',.943,.088],[293,'worry',.748,.181],
  [644,'question',.78,.151],[662,'alarm',.764,.218],[687,'hush',.94,.083],[714,'worry',.929,.134],
  [marks.answer,'worry',.813,.116],[744,'hush',.918,.039],[762,'wry',.717,.065],[783,'hush',.556,.058],
  [819,'question',.671,.126],[868,'alarm',.92,.383],[1461,'alarm',.757,.247],[1493,'hush',.641,.137],
  [1513,'wry',.774,.08],[1534,'smile',.996,.333],[1557,'smile',.98,.41],[1572,'smile',.894,.171]]

function head(a:number):V{
  const c=at(a)
  const yaw=c([203,-18],[224,19],[237,15],[262,23],[290,4],[310,-9],
    [639,16],[667,11],[684,-9],[717,-3],[731,-6],[750,16],[762,11],[791,17],
    [864,20],[1460,31],[1489,3],[1519,-46],[1534,-42],[1558,21],[1577,36])
  const pitch=c([203,1],[224,19],[238,14],[275,26],[299,19],[643,13],[658,9],[686,13],[701,11],
    [731,13],[749,6],[767,12],[802,10],[880,16],[1460,8],[1484,-6],[1524,2],[1547,-11],[1579,-17])
  const bank=c([211,5],[249,-4],[296,3],[642,-6],[678,2],[703,-2],[731,-5],[755,5],
    [779,1],[834,-2],[1460,2],[1487,-6],[1518,5],[1543,8],[1566,-2])
  return [yaw,pitch,bank]
}

function lean(t:number,a:number){
  const breath=Math.sin(t*.091)
  const reach=ease(a,739,792)-ease(a,839,881)
  const over=pulse(a,257,49,60),drop=ease(t,1479,1511)
  const height=3.69+.021*breath-.092*over+.03*reach-.086*drop
  const ribs:V=[5+4*over-2*reach,3+7*over+breath+2*reach,.58+.88*breath-.63*drop]
  return block({who:'ama',t,place,walk,height,head:head(a),ribs,pelvis:[1,2,1],
    phase:t*.083,air:.158+.26*drop,flutter:.158*breath})
}

function free(a:number){
  return motion(a,[[208,-12,43,.31,.16,9,.32],[247,-6,48,.36,.093,21,.09],[303,-11,52,.367,.095,11,.19],
    [648,-7,48,.326,.134,9,.243],[731,-6,51,.338,.137,14,.377],[767,-11,49,.373,.266,13,.468],
    [816,-8,45,.416,.212,16,.291],[857,-4,52,.398,.073,15,.119],[1460,-5,56,.357,.1,12,.16],
    [1517,-4,39,.326,.17,6,.223],[1565,-5,54,.314,.084,14,.233]])
}

function gaze(a:number,key:V){
  if(a<400)return mix([1,3.46,4.184],[-4.57,6.35,1.437],ease(a,278,309))
  if(a<1000)return mix(port.center,key,ease(a,655,663)-ease(a,marks.answer,marks.answer+6))
  const c=at(a)
  return [c([1454,6],[1484,.432],[1507,-3.51],[1523,-3.31],[1548,4],[1574,8]),
    c([1454,5.69],[1483,8.84],[1507,6.417],[1527,6.55],[1576,9.33]),c([1464,5],[1507,.627],[1562,4])] as V
}

export function listen({t,action:a}:Page){
  const ama=lean(t,a)
  const move=stroke(a),prop=within(move.key,place)
  const pose=perform(ama.stance.job,{prop,load,other:free(a)})
  const focus=place.local(gaze(a,add(move.key.center,move.key.basis.x,-.166)))
  const lids=blink(a,219,272,653,704,745,804,829,1472,1504,1541)
  const beat={time:a,keys:expression,focus,blink:lids,eyeTravel:.26,levelGaze:true,drop:2.62*Math.sin(a*.103)}
  return {t,action:a,...move,load,ama:cast(ama,pose,beat)}
}
export type Reply=ReturnType<typeof listen>
