import {tracking} from '../../../src/construction/travel/course.ts'
import {type P,group,mask,stroke,shove,star,round,oval,rect,glint,snow,ice,stream,repeat} from '../station/style.mts'
import {express} from '../station/train.mts'
import {axes} from '../station/projection.mts'
import {at,blink,ease,pulse} from '../station/company.mts'
import {frame,blank} from '../lantern/stage.mts'
import {ivory,causeway} from '../umbra/opal.mts'
import {paperPlan,paperBird,bluePrint,smallPrint} from './paper-bird.mts'
import {pip} from './pip.mts'
import {hatchling} from './copper.mts'
import {lacquer} from './enamel.mts'
import {skyDyes,flare} from './ether.mts'

function leader(t:number){
  const c=at(t)
  const x=c([1662,937],[1693,889],[1723,952],[1759,1023],[1803,1020])
  const y=c([1668,472],[1692,523],[1713,449],[1746,469],[1777,485],[1804,502])
  const lift=c([1661,6],[1694,-5],[1707,3],[1739,14],[1776,-3],[1804,-4])
  const wing=457+.697*(t-1669)-14.4*ease(t,1754,1824)
  const size=195+41*ease(t,1668,1751)
  const look=c([1668,-7],[1704,9],[1733,8],[1751,-8],[1783,6],[1805,-6])
  const fold=pulse(t,1711,16,13)*.474
  const gape=pulse(t,1727,5,8)+pulse(t,1737,4,8)
  return {x,y,size,wing,look,bank:lift,fold,shut:blink(t,1716,1762),gape}
}
function small(t:number){
  const c=at(t)
  const x=c([1664,1486],[1696,1522],[1720,1463],[1752,1518],[1775,1576],[1807,1549])
  const y=c([1668,607],[1686,574],[1712,623],[1737,603],[1759,593],[1771,603],[1804,601])
  const nod=c([1669,9],[1697,-8],[1728,6],[1744,9],[1765,-13],[1782,4],[1802,-7])
  const size=146+31*ease(t,1669,1730)
  const fan=.941-.545*pulse(t,1739,18,9)
  const gape=pulse(t,1767,5,8)+pulse(t,1777,4,9)
  const roll=9*Math.cos(t*.08)-5
  return {t,x,y,size,nod,roll,yaw:-14+5*Math.sin(t*.053),bank:13*Math.sin(t*.084),tilt:5,
    phase:1.15+.327*(t-1669),fan,gape,shut:blink(t,1701,1750,1789),fold:1,look:-.94}
}

const camera=()=>tracking([0,0,0],-6,3,467,215,-3.3)
const first=(t:number)=>bluePrint(camera(),leader(t))
const second=(t:number)=>smallPrint(camera(),small(t))

export function count(t:number){
  const p=leader(t),q=small(t)
  const u=ease(t,1664,1729),k=1.039
  const shadow=([x,y]:P):P=>[k*x-594-61*u,k*y+304-62*u]
  function cast<U extends {x:number,y:number,size:number}>(b:U){
    const [x,y]=shadow([b.x,b.y])
    return {...b,x,y,size:k*b.size}
  }
  const blue=paperPlan(t,first)[0]?.mode==='solid'?paperBird(first(t)):pip(p)
  const copper=paperPlan(t,second)[0]?.mode==='solid'?paperBird(second(t)):hatchling(q)
  const lead='offset' in blue?blue.offset(cast(p)):pip(cast(p))
  const follow='offset' in copper?copper.offset(cast(q)):hatchling(cast(q))
  return {blue,copper,lead,follow,shadow,p,q}
}

function afterimage(t:number,b:{x:number,y:number,size:number},warm=false){
  const r=stream(warm?364:327)
  return repeat(49,i=>{
    const u=(r()+t*.014)%1
    const y=(r()-.5)*163*u+43*Math.sin(t*.071-6*u)
    const x=b.x+b.size*.526+731*u
    const j=b.y+y,s=1.77+13*r()**3
    return round(x,j,4.12*s,warm?'@cherry12':'@cold',undefined,0,.78*(1-u))
      +star(x,j,s,i%3?warm?snow:ice:glint,1-u)
  })
}

function race(t:number){
  const x=-51-(t-1669)*1.91
  const cam=camera()
  const base=axes([x,42.634,0],3.4,0,2.5)
  const art=express(cam,base,t+1800,-x*26,0,1,6)
  const [i,j]=cam.screen(base(-3,4,-3))
  const light=oval(i,j,261,123,'@blaze',.817)+star(i,j,37,snow)
  return {cam,art:art+light}
}

function castShadows(b:ReturnType<typeof count>){
  const a=b.lead.paint(true).replaceAll('#1c1632','#141336')+b.follow.paint('cast')
  const edge=shove(-3,7,a.replaceAll('#141336','#b72848'),0,1,.56)
  return mask('cast12','M-6 394L1931 164V967L-6 1206Z',edge+group('two-shadows',a,'',.949))
}

export function preview(t:number){
  const {cam,art}=race(t),b=count(t)
  const l=blank(),u=ease(t,1667,1805)
  l.Sky=rect(0,-1,1920,1082,'@cinnabar12')+oval(364,463,1526,862,'@flare',.879)
    +flare(t,287+259*u,324-219*u)
  l.Distance=art
  l.Deck=shove(0,-126,causeway(t),0,1,1,1.104)
  l.Shadows=castShadows(b)
  l.Rear=afterimage(t,b.p)+afterimage(t,b.q,true)
  l.Flight=b.blue.paint()+b.copper.paint()
  const g=pulse(t,1782,9,11)
  l.Wind=star(...b.copper.eye,34,glint,g)+shove(...b.copper.eye,stroke('M-86 0H86',glint,2),-6,1,g)
  l.Light=rect(0,0,1920,1080,'@corner')+oval(157,113,423,611,'@flare',.21)
  return frame(l,cam,[],skyDyes()+ivory()+lacquer())
}

export function finaleDepth(t:number){
  return [...paperPlan(t,first),...paperPlan(t,second)]
}
