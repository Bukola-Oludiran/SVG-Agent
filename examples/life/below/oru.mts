import {add,mul,sub,dist,norm,type V} from '../../../src/construction/space.ts'
import {movingFloor,suspend} from '../../../src/construction/lantern/swing.ts'
import {spin} from '../../../src/construction/handoff/geometry.ts'
import {plant} from '../../../src/construction/performance/feet.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {placement,at,pulse,ease,blink,motion,block,cast,type Walk,type FaceKey} from '../station/company.mts'
import {head,kilos,gravity,mount,type Lamp} from '../lantern/motion.mts'
import {carry} from '../umbra/load.mts'
import {listen} from './ama.mts'
import {exposure} from './score.mts'

const offset=-4.56
const place=placement([offset+.709,0,.342],10)
const walk:Walk={left:{start:plant(offset+1.572,.712,29),steps:[]},right:{start:plant(offset+.051,-.128,7),steps:[]}}
const expression:FaceKey[]=[
  [204,'alarm',.563,.272],[222,'hush',.892,.141],[241,'question',.716,.184],[273,'worry',.772,.111],
  [299,'hush',.691,.037],[317,'question',.621,.172],[394,'question',.782,.246],[427,'worry',.91,.128],
  [452,'hush',.916,.038],[477,'question',.488,.117],[501,'alarm',.871,.329],[517,'hush',.583,.201],
  [1460,'worry',.649,.196],[1476,'alarm',.952,.408],[1501,'question',.713,.261],[1515,'wry',.872,.143],
  [1540,'smile',1,.497],[1555,'smile',.812,.217],[1573,'smile',.953,.451]]

function position(t:number):V{
  const k=at(t)
  const x=k([202,2.308],[253,2.471],[314,2.277],[392,2.427],[437,2.312],[465,2.18],[511,2.246],[1459,2.352],[1497,2.408],[1552,2.348])
  const y=k([205,5.647],[250,5.485],[301,5.926],[394,6.468],[432,6.863],[465,6.626],[502,6.68],[553,5.79],[1460,5.746],[1491,5.581],[1564,5.791])
  const z=k([202,1.55],[253,1.773],[323,1.545],[409,1.726],[443,1.806],[478,1.697],[517,1.738],[1461,1.528],[1540,1.591])
  return [x+offset,y,z]
}

const floor=(t:number)=>movingFloor([0,.032*Math.sin(.069*t),.056*Math.sin(.103*t)],[0,.23*Math.cos(t*.041),.378*Math.sin(t*.081)])
let integrate:ReturnType<typeof suspend>
function lantern(t:number):Lamp{
  integrate??=suspend({first:190,last:1582,fps:30,substeps:8,length:1.52,gravity,drag:2.731,
    anchor:u=>floor(u).world(position(u))})
  const k=at(t)
  const yaw=k([205,21],[284,26],[390,24],[438,13],[471,22],[514,19],[1460,24],[1551,28])
  const bar={center:position(t),basis:spin([yaw,0,0])}
  const s=integrate(t),rig=mount(bar,floor(t),s.axis)
  const velocity=mul(sub(position(t+.01),position(t-.01)),1500)
  const kg=kilos.light,tension=kg*head*s.reaction
  const effort=.092+(.563+.218*Math.max(0,s.reaction/gravity-1))*kg/kilos.heavy
  return {t,...rig,velocity,kg,force:mul(rig.axis,-tension),effort,closing:1,spin:s.velocity,tension}
}

function turn(t:number):V{
  const c=at(t)
  const yaw=c([204,38],[225,19],[246,25],[278,33],[310,18],[395,31],[423,16],[448,11],[476,24],
    [509,32],[1460,24],[1474,-11],[1506,38],[1529,43],[1553,8],[1579,25])
  const nod=c([201,-7],[226,17],[269,14],[287,1],[310,13],[394,3],[432,13],[461,16],[498,1],[515,9],
    [1461,11],[1481,-12],[1516,1],[1548,-5],[1574,-14])
  const roll=c([204,7],[241,-2],[275,3],[296,-6],[398,-5],[441,2],[479,-5],[506,5],
    [1459,-3],[1478,5],[1517,9],[1546,-4],[1578,3])
  return [yaw,nod,roll]
}

function stance(t:number){
  const over=pulse(t,238,33,52)
  const breath=Math.sin(t*.113),lift=ease(t,393,441)-ease(t,510,562)
  const ribs:V=[-11.4+12*lift,2.6+4*over+1.3*breath,-.65+1.71*over+breath]
  const height=3.643+.033*breath-.083*over+.052*lift
  return block({who:'oru',walk,t,place,height,head:turn(t),ribs,pelvis:[0,1,1],
    phase:t*.054,air:.161+.221*ease(t,1462,1534),flutter:.136*breath})
}

function shield(t:number){
  return motion(t,[[201,21,54,.413,-.05,13,.199],[231,27,67,.28,-.331,12,.119],
    [256,11,77,.383,-.172,22,.3],[307,14,85,.254,-.161,27,.232],
    [390,3,55,.247,-.087,14,.283],[421,22,63,.223,-.337,20,.236],[441,41,61,.067,-.719,26,.078],
    [467,51,43,-.217,-.837,27,.012],[481,49,41,-.221,-.82,29,.037],[514,51,42,-.196,-.872,32,.044],
    [1460,21,59,.231,-.176,25,.228],[1509,26,62,.354,-.134,27,.111],[1545,13,69,.372,-.192,19,.183],
    [1572,17,56,.371,-.226,14,.289]])
}

function look(t:number,center:V):V{
  const k=at(t)
  if(t>1400)return [k([1461,-2],[1471,-6],[1491,-3],[1502,.1],[1532,.47],[1551,-6],[1578,2]),
    k([1461,6],[1477,9],[1505,6.4],[1533,6.5],[1554,8],[1578,9.7]),k([1486,4],[1504,.69],[1529,.8],[1546,4])]
  if(t>380&&t<470)return center
  return [k([204,.36],[232,-1],[251,0],[310,-1],[483,.14],[515,2]),
    k([203,6.53],[219,3.633],[262,4],[284,6.62],[309,4.23],[473,5.64],[515,5.67]),3.863]
}

export function deck(t:number){
  const p=stance(t),lamp=lantern(t)
  const {ama,key}=listen(exposure(t,{}))
  const focus=place.local(look(t,lamp.center))
  const beat={time:t,focus,keys:expression,eyeTravel:.264,levelGaze:true,
    blink:blink(t,212,266,303,408,448,489,1486,1511,1543),drop:2.74*Math.sin(t*.107)}
  const oru=cast(p,carry(p,lamp,shield(t)),beat)
  return {t,load:'light' as const,oru,ama,key,lamp,camera:gate(t)}
}
export type Deck=ReturnType<typeof deck>

const side=norm([-.94,.092,.31])
export function canopy({oru,lamp}:Deck){
  const point=oru.place.world(oru.actor.right.seat.hand.local([0,.37,0]))
  const target=add(lamp.center,side,.786)
  return 1-ease(dist(point,target),.133,1.29)
}

function gate(t:number){
  if(t<350)return tracking([-1.693,5.487,.278],-12+7*ease(t,193,320),8,24,9.284-.867*ease(t,208,318),-2)
  if(t<600){
    const k=ease(t,395,498)
    return tracking([-2.912,5.74+.075*k,.782],-8-12*k,-3+4.4*k,19,6.935-.36*k,-2.261+1.88*k)
  }
  return tracking([-1.746,6.051,.111],-6+15*ease(t,1461,1572),-5,24,7.396,1.621)
}
