import {tracking} from '../../../src/construction/travel/course.ts'
import {type V,type P,shove,round,stream,repeat,star,glint,ice,oval,} from '../station/style.mts'
import {jig,axes} from '../station/projection.mts'
import {express} from '../station/train.mts'
import {frame} from '../lantern/stage.mts'
import {at,ease,pulse} from '../station/company.mts'
import {viaductArt} from './viaduct.mts'
import {paperPlan,paperBird,bluePrint,smallPrint} from './paper-bird.mts'
import {pip} from './pip.mts'
import {hatchling} from './copper.mts'
import {concealed} from './taps.mts'
import {survey,skylineArt} from './station-depth.mts'
import {skyDyes,flare,cascade} from './ether.mts'
import {opal} from './opal.mts'
import {lacquer} from './enamel.mts'

function arrival(t:number){
  const s=ease(t,71,182),u=ease(t,156,233)
  const x=3+75*((209-t)/121)**2
  const aim:V=[34-34*s,-1.4-15*s-3*u,1]
  const cam=tracking(aim,-26+38*s+9*u,-5+6*s,148+73*s-68*u,74+46*s-74*u,14-19*s+7*u)
  return {cam,x,car:axes([x,0,0])}
}
function leaving(t:number){
  const u=(t-1573)/95,s=ease(t,1567,1681)
  const x=3-87*(.22*u+.78*u*u)
  const aim:V=[1-52*u*u,-13+12*s,1]
  const cam=tracking(aim,9-33*s,1+3*u,207+49*u,111+30*u,-5+14*u)
  const height=s*3.33+16*u*u
  return {cam,x,car:axes([x,height,0],-7*s,0,-6.34*u)}
}

const approach=(t:number)=>arrival(t).cam
const exit=(t:number)=>leaving(t).cam
export const stationPlan=(t:number)=>survey(t,t>1000?exit:approach)

export function viaduct(t:number){
  const dawn=t>1000
  const {cam,x,car}=dawn?leaving(t):arrival(t)
  const set=jig(cam,axes([0,0,0]))
  const eye=set.p(0,-21.7,4.6)
  const rail=set.p(0,-2.064,3)
  const nose=cam.screen(car(-4.147,4.18,-3))
  return {t,dawn,cam,car,x,eye,rail,nose,set}
}
type Scene=ReturnType<typeof viaduct>

function movingLights(t:number,p:P,k:number){
  const r=stream(78)
  return repeat(36,i=>{
    const u=(r()+t*.0199)%1
    const x=p[0]+k*u,y=p[1]+Math.sin(t*.053-7*u)*24+(r()-.5)*99*u
    const s=1.72+7*r()**3
    return round(x,y,s*4.064,'@cold',undefined,0,1-u)+star(x,y,s,i%3?ice:glint,1-u)
  })
}
function edge(b:{eye:P,paint:(flat?:boolean)=>string},size:number){
  const hue=b.paint(true).replaceAll('#1c1632','#fffbc7').replaceAll('#141336','#ffe49b')
  const distance=1.92+size*.0226
  const glow=round(...b.eye,size*2.31,'@blaze',undefined,0,.614)
  return glow+shove(-distance,-distance,hue,0,1,.95)+b.paint()
}
function inbound(t:number){
  const {set,cam}=viaduct(t)
  const c=at(t)
  const x=c([87,42],[149,25],[180,17],[205,10])
  const y=c([87,-12],[123,-22],[163,-32],[181,-25],[211,-12])
  const p=set.base(x,y,9),[u,v]=cam.screen(p)
  const size=3.145*cam.focal/cam.depth(p)
  return {x:u,y:v,wing:444+(t-88)*.72,size,bank:cam.roll+9*Math.sin(t*.082)}
}
const landing=(t:number)=>bluePrint(approach(t),inbound(t))
function arrivalBirds({t,set}:Scene){
  const c=at(t)
  const {x:u,y:v,size}=inbound(t)
  const blue=paperPlan(t,landing)[0]?.mode==='solid'?paperBird(landing(t)):pip(inbound(t))
  const b=c([88,35],[132,9],[155,-1],[172,1],[205,-.5])
  const a=c([88,-14],[121,-17],[149,-24],[165,-21],[209,-22])
  const [i,j]=set.p(b,a,5.61)
  const small=hatchling({...concealed(t),x:i,y:j,size:1.873*set.scale(b,a,5.61),fan:.843,phase:t*.33})
  return {pair:movingLights(t,[u+19,v],363)+edge(blue,size),glass:small.paint(true)}
}
function dawnFlight(t:number){
  const u=(t-1573)/95
  const c=at(t),x=c([1573,1268],[1608,700],[1641,501],[1672,974])
  const y=c([1573,599],[1599,701],[1633,854],[1662,598],[1672,428])
  const size=39+158*u*u
  const roll=c([1573,-32],[1603,-18],[1632,0],[1654,17],[1672,4])
  const blue={x,y,size,wing:465+u*86,bank:roll,fold:.61*pulse(t,1597,18)}
  const i=x+211+307*u,j=y+95*Math.sin(t*.091)+69*u*u
  const red={...concealed(t),x:i,y:j,size:size*.689,roll:-roll+4,
    bank:15*Math.sin(t*.079),phase:.327*t,fan:.919}
  return {blue,red}
}
const flight=(t:number)=>bluePrint(exit(t),dawnFlight(t).blue)
const pursuit=(t:number)=>smallPrint(exit(t),dawnFlight(t).red)
function departing(t:number){
  const {blue:p,red:q}=dawnFlight(t),{x,y,size}=p,{x:i,y:j}=q
  const blue=paperPlan(t,flight)[0]?.mode==='solid'?paperBird(flight(t)):pip(p)
  const red=paperPlan(t,pursuit)[0]?.mode==='solid'?paperBird(pursuit(t)):hatchling(q)
  const steps=movingLights(t,[x+size*.548,y+13],287)+movingLights(t+4,[i+size*.51,j],466)
  return {pair:steps+edge(blue,size)+edge(red,size*.689),glass:''}
}

function stars(t:number){
  const r=stream(3492)
  return repeat(196,i=>{
    const x=r()*2112-118+t*.589,y=r()*692-92,radius=.374+r()**4*4
    return star(x,y,radius,i%4?ice:glint,.633+.34*Math.sin(.082*t+i))
      +round(x,y,radius*8,'@cold',undefined,0,.42)
  })
}

export function preview(t:number){
  const q=viaduct(t),{cam,x,car,set,dawn,nose}=q
  const s=dawn?(t-1573)/95:ease(t,87,194)
  const plan=stationPlan(t)
  const l=skylineArt(t,dawn?745+93*s:991-236*s,plan.skyline)
  l.Sky+=dawn?flare(t,471+354*s,579-231*s):stars(t)
  const light=oval(...nose,201,66,'@blaze',.81)+star(...nose,27,glint)
  const a=dawn?departing(t):arrivalBirds(q)
  l.Deck=viaductArt(set,t,plan)
  l.Shadows=a.glass
  l.Middle=express(cam,car,t+1800,-x*26,0,1,6)+light
  l.Flight=a.pair
  l.Wind=cascade(t,3.21*t,.96)
  l.Light+=dawn?oval(417,548,786,921,'@flare',.319):oval(1343,994,1073,548,'@cold',.311)
  return frame(l,cam,[],skyDyes()+opal()+lacquer())
}

export function crossingDepth(t:number){
  const birds=t<1000?paperPlan(t,landing):[...paperPlan(t,flight),...paperPlan(t,pursuit)]
  return [...stationPlan(t).decisions,...birds]
}
