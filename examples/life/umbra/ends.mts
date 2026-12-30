/** The inherited exit of Chapter X and the race along the opal rail. */
import {tracking} from '../../../src/construction/travel/course.ts'
import {kingfisher} from '../lantern/sky.mts'
import {frame,levels} from '../lantern/stage.mts'
import {together} from '../farewell/outlook.mts'
import {ink,night} from '../farewell/horizon.mts'
import {at,ease,pulse} from '../station/company.mts'
import {express} from '../station/train.mts'
import {axes} from '../station/projection.mts'
import {glint,snow,oval,star,round,stroke,group,shove,pt,repeat,stream,ice} from '../station/style.mts'
import {engraving,projectBird,type Print} from './lock.mts'
import {causeway,ivory,onGlass} from './opal.mts'
import {dust} from './blue-hour.mts'

export const preview=(t:number)=>t<=48?leave(t):companions(t)

function leave(t:number){
  const stage=together(1799+t)
  if(t===1)return stage
  const {layers,cam}=stage
  const k=1+.162*ease(t,0,59)
  const c=at(t),h=565.272+14.83*(1-Math.exp(-(t-1)*.071))
  const x=c([-9,501],[1,315],[18,183],[46,-252])
  const y=c([-9,572],[1,589.49],[13,691],[29,792],[54,637])
  const tilt=c([1,15.66],[18,-24],[35,6],[53,28])
  const fly=kingfisher(h,x,y,71+19*ease(t,1,47),tilt,-3.88+.27*t)
  layers.Flight=group('returning-bird',fly)
  for(const key of levels)layers[key]=shove(1180*(1-k),859*(1-k),layers[key],0,k)
  return frame(layers,cam,[],ink())
}

export function pair(t:number){
  const c=at(t)
  const wing=c([1697,435],[1748,475],[1774,491],[1789,497.66],[1800,engraving.wing])
  const bank=c([1704,-14],[1729,21],[1759,-8],[1791,19],[1807,14])
  const x=c([1680,2935],[1705,2107],[1738,1332],[1763,1191],[1789,1288],[1817,1132])
  const y=c([1690,343],[1712,549],[1730,439],[1753,384],[1771,529],[1808,479])
  const size=c([1701,129],[1744,198],[1773,184],[1810,233])
  const bird={x,y,wing,bank,size}
  const lead=c([1701,349],[1741,673],[1766,492],[1798,667])
  const echo={x:x-lead,y:741+.32*(y-455),wing,bank,size:size*1.178}
  return {bird,echo}
}

function rider(t:number){
  const x=-105-2.954*(t-1705)
  const cam=tracking([0,0,0],-5,4,643,317,-6)
  const base=axes([x,38.78,0],5)
  const [i,j]=cam.screen(base(6,2,0))
  const line=stroke('M-204 448L2225 193',glint,4.21)
  const wind=oval(i,j,337,79,'@blaze',.7)
  const train=express(cam,base,t+1800,-x*26,0,1,6)
  return {cam,art:wind+line+train}
}

function reflection(t:number,q:Print){
  const {marks,paint}=projectBird(q)
  const [x,y]=marks[0]!
  const shape=paint(true)
  const edge=shove(0,5,shape.replaceAll('#1c1632','#ed7c34'),0,1,.532)
  const body=group('companion',shape.replaceAll('#1c1632','#11133a'),'',.939)
  const alive=ease(t,1774,1789)
  const flash=pulse(t,1789,10,11)
  const wink=round(x,y,74,'@blaze')+round(x,y,12,'@lightEye')+star(x,y,17+36*flash,snow)
  return edge+body+group('wink',wink,'',alive)
}

function tail(t:number,q:Print){
  const r=stream(77434)
  return repeat(63,i=>{
    const k=(r()+t*.0113)%1
    const v=1-k
    const x=q.x+q.size*.55+1103*k
    const y=q.y+50+(r()-.5)*(67+144*k)+63*Math.sin(t*.055-4.13*k)
    const scale=r()**3*15+1.8
    const tip=star(x,y,scale,i%3?ice:glint,.856*v)
    return round(x,y,scale*4.37,'@cold',undefined,0,v)+tip
  })
}

function companions(t:number){
  const d=8.27*(t-1705)+63
  const layers=night(t+2395,d,48)
  const {cam,art}=rider(t)
  const {bird,echo}=pair(t)
  layers.Distance=art
  layers.Deck=causeway(t)
  layers.Shadows=onGlass(t,reflection(t,echo))
  layers.Rear=tail(t,bird)
  layers.Flight=projectBird(bird).paint()
  layers.Wind=dust(t,3*d)
  const [x,y]=projectBird(bird).marks[0]!
  const glint=stroke('M'+pt(x-27,y)+'h54',snow,1)+star(x,y,37,snow)
  layers.Light+=group('spark',glint,'',pulse(t,1771,5,8))
  return frame(layers,cam,[],ink()+ivory())
}
