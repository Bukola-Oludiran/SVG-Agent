/** The camera follows a point between the beaks. Let Pip catch up,
 * pass on the far side and bank into the rising air before the chick. */
import {type V,type P,add,mix,dot} from '../../../src/construction/space.ts'
import {tracking,type Camera} from '../../../src/construction/travel/course.ts'
import {at,ease,pulse,blink} from '../station/company.mts'
import {pip} from './pip.mts'
import {hatchling} from './copper.mts'
import {referencePoints} from '../../../src/construction/clockwork/bird.ts'
import {clockSize,depthPlan} from './shot-depth.mts'
import {fledgling,kingfisher,liveBird} from './flight-ink.mts'
import {fall} from './flight.mts'

function camera(t:number,p:V,lead:V){
  const c=at(t)
  if(t<1249){
    const aim=add(p,[c([1147,-.2],[1198,.21],[1248,-.22]),c([1147,-.491],[1185,.13],[1211,-.195],[1248,.257]),0])
    const angle=c([1146,-24],[1177,-6],[1219,24],[1248,13])
    const width=c([1146,2.366],[1174,3.156],[1234,1.531],[1248,1.856])
    return tracking(aim,angle,6-24*ease(t,1147,1224),8,width,c([1147,7],[1193,24],[1248,-23]))
  }
  if(t<1387){
    const u=c([1249,.24],[1263,.34],[1304,.53],[1341,.541],[1387,.333])
    const width=c([1249,8.32],[1271,6.218],[1312,3.536],[1341,4.659],[1388,3.75])
    return tracking(mix(p,lead,u),c([1249,1],[1301,-39],[1340,-12],[1387,10]),3,7,width,14-23*ease(t,1249,1372))
  }
  const u=ease(t,1395,1469)
  return tracking(add(p,[-.126-.267*u,.11-.045*u,0]),-7+21*u,1-12*u,7,1.628+.61*u,8-21*u)
}

function pupil(cam:Camera,t:number,p:V){
  const [x,y]=cam.screen(p),c=at(t)
  const size=.319*cam.focal/cam.depth(p)
  const yaw=c([1146,-27],[1178,-18],[1208,21],[1237,11],[1271,-18],[1324,4],[1386,-9],[1439,-21],[1460,9])
  const roll=cam.roll+c([1146,22],[1164,97],[1192,154],[1213,38],[1257,63],[1292,81],
    [1320,59],[1366,24],[1396,17],[1417,-18],[1438,-24],[1461,-9])
  const gape=pulse(t,1166,35,44)+.92*pulse(t,1313,17,28)+.84*pulse(t,1444,6,8)
  const fan=.242+.175*Math.sin(t*.097)+.568*ease(t,1376,1396)
  const phase=t<1387?2.17+(t-1387)*.291:2.17+(t-1387)*.314
  const nod=c([1147,26],[1181,5],[1206,-31],[1234,12],[1264,-19],[1302,-6],[1338,7],[1388,-16],[1426,-7],[1454,12])
  const bank=c([1147,-6],[1193,15],[1220,27],[1263,-28],[1309,13],[1365,-21],[1429,-7],[1451,19])
  const face={look:1.23*Math.sin(t*.031),shut:blink(t,1173,1201,1247,1307,1388,1404,1448)}
  return {x,y,t,size,yaw,roll,nod,gape,fan,phase,bank,tilt:12*Math.sin(t*.063),fold:ease(t,1158,1278),...face}
}

function pilot(cam:Camera,t:number,p:V){
  const [x,y]=cam.screen(p)
  const c=at(t)
  const bank=c([1249,-58],[1298,-43],[1327,-13],[1346,11],[1371,26],[1412,9])
  const size=.42*cam.focal/cam.depth(p)
  const wing=447+.705*(t-1249)
  const fold=c([1249,.938],[1276,.871],[1299,.251],[1316,0],[1352,.47],[1378,.04])
  return {x,y,bank:bank+cam.roll,size,wing,fold,look:11*Math.sin(t*.091)}
}

function stage(t:number){
  const {pose,lead,velocity}=fall(t)
  const cam=camera(t,pose,lead)
  const small=pupil(cam,t,pose),big=pilot(cam,t,lead)
  const behind=cam.depth(lead)>cam.depth(pose)
  return {cam,small,big,velocity,behind,pose,lead}
}

function actors(f:ReturnType<typeof stage>){
  return {copper:fledgling(f.small,f.pose,f.cam),pip:kingfisher(f.big,f.lead,f.cam)}
}

const plateView=(f:number)=>{
  const cam=stage(f).cam
  const screen=(p:V):P=>[dot(cam.x,p)*.876,-dot(cam.y,p)*.876]
  return {at:cam.at,depth:(p:V)=>1000-dot(cam.eye,p),screen}
}
function dropPlan(){
  const rear:V=[0,0,clockSize.lo*.84],origin:V=[0,0,0]
  const sample=()=>({points:[{name:'housing',world:rear,flat:origin}]})
  return depthPlan(1147,plateView,[{id:'lock',modes:['flat','solid'],sample}])
}
const routes=new Map<number,ReturnType<typeof depthPlan>>()
export function flightPlan(t:number){
  const first=t<1249?1147:t<1387?1249:1387
  const known=routes.get(first)
  if(known)return known
  const cast=first===1249?['copper','pip'] as const:['copper'] as const
  const parts=cast.map(id=>({id,modes:['flat','solid'] as const,
    sample:(k:number)=>referencePoints(actors(stage(k))[id])}))
  const plan=depthPlan(t,k=>stage(k).cam,parts)
  if(first===1147)plan.push(...dropPlan())
  routes.set(first,plan)
  return plan
}

export function company(t:number){
  const f=stage(t),plan=flightPlan(t),cast=actors(f)
  const chick=plan[0]?.mode==='solid'?liveBird(f.cam,cast.copper,t):hatchling(f.small)
  const blue=plan.find(p=>p.id==='pip')?.mode==='solid'?liveBird(f.cam,cast.pip,t):pip(f.big)
  return {...f,plan,chick,blue}
}
