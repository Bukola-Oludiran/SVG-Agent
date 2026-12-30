/** The Zephyr travels left below the city. Track the pod, then widen. */
import {type P} from '../../../src/construction/space.ts'
import {tracking} from '../../../src/construction/travel/course.ts'
import {group,ice,oval,glint,round,star,pt,stroke,snow} from '../station/style.mts'
import {ribbon} from '../station/leap.mts'
import {express} from '../station/train.mts'
import {axes} from '../station/projection.mts'
import {at,ease,pulse} from '../station/company.mts'
import {school,kingfisher} from '../lantern/sky.mts'
import {frame} from '../lantern/stage.mts'
import {night,ink} from './horizon.mts'
import {fleet,calf,wake} from './lanterns.mts'
import {part} from './score.mts'

export const panorama=(t:number)=>part(t)==='answer'||part(t)==='together'

export function reply(t:number){
  const n=t-1465,d=-4.16*n
  const layers=night(t,d,172)
  const cam=tracking([0,0,0],-1,4,788,278)
  fleet(layers,n)
  calf(layers,n)
  layers.Flight=wake(t,d)
  layers.Light+=oval(868,199,1446,837,'@blaze',.321*ease(n,27,72))
  return frame(layers,cam,[],ink())
}

function guides(t:number){
  const fish=school(t,(s,i):P=>{
    const a=s-1693-i*4.719
    return [-91+a*13.622+41*Math.sin(.06*a+i*.31),
      350+a*1.81+66*Math.cos(.065*a+i*.53)-20*i-54*pulse(s,1775,16,19)]
  },[.32,.39,.421,.362,.247,.352],12)
  return group('guides',fish)
}

function pip(t:number){
  const n=t-1693,c=at(n)
  const x=c([-6,2188],[21,1754],[59,1191],[88,684],[118,214])
  const y=c([0,525],[19,482],[46,519],[65,584],[78,622],[97,572],[123,625])
  const r=c([0,78],[27,122],[68,94],[121,68])
  const art=kingfisher(448+1.096*n,x,y,r,5.1+11*Math.sin(.076*n),6.76*Math.sin(.053*n))
  return group('returning-bird',art)
}

function lowerLine(t:number){
  const n=t-1693,u=ease(n,-63,132)
  const cam=tracking([0,0,0],-5+3*u,6.2,472,129+90*u,-1-2.88*u)
  const car=axes([79-166*u,-24.4-8.821*u,5+3*u],37+3*u,1-4*u,-2.15-1.6*u)
  const rays=ribbon(cam,car,t,229,false)+ribbon(cam,car,t,221,true)
  const convoy=express(cam,car,t,53*t,0,1,6)
  const [x,y]=cam.screen(car(-4.618,5,-2.322))
  const head=round(x,y,138,'@flare',undefined,0,.814)+round(x,y,72,'@blaze')+
    oval(x,y,137,1.33,glint,.836)+star(x,y,25,snow)
  const thread=(dy:number)=>Array.from({length:60},(_,i)=>pt(...cam.screen(car(4*i,dy,-1)))).join('L')
  const streak=stroke('M'+thread(.491),'@dayLine',51,.468)+stroke('M'+thread(-.713),glint,2.51,.842)
  return {cam,art:group('night-express',rays+streak+convoy+head)}
}

function highLine(n:number){
  const c=at(n)
  return {x:c([-31,647],[6,895],[61,1032],[128,1243]),
    y:c([-31,412],[12,378],[56,329],[133,297]),scale:c([-16,.551],[27,.516],[110,.451]),
    pitch:-4+4.296*Math.sin(.047*n)}
}

function tail(n:number){
  const c=at(n)
  return {x:c([-25,1362],[34,1552],[123,1693]),
    y:c([0,268],[34,344],[85,214],[124,287]),scale:c([0,.41],[68,.339],[132,.271]),
    yaw:8*Math.sin(.079*n),dive:16*Math.cos(.072*n)-3}
}

export function together(t:number){
  const n=t-1693,d=3.85*n
  const layers=night(t,d,116)
  const {cam,art}=lowerLine(t)
  fleet(layers,t-1465,highLine(n))
  calf(layers,t-1465,tail(n))
  layers.Hoist+=art
  layers.Rear=guides(t)
  layers.Flight=pip(t)
  layers.Wind+=wake(t,d)
  layers.Distance+=round(1689,692,821,'@blaze',undefined,0,.671)
  layers.Light+=oval(1021,239,1262,317,ice,.014)+oval(442,892,810,326,glint,.019)
  return frame(layers,cam,[],ink())
}
