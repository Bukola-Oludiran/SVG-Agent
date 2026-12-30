/** Day coins. A fish is a chain of ten links, a hinged fin, a forked
 * tail, a rounded gill plate and a lacquered eye. */
import {type P,lerp,op,range,tau,rad,repeat,stream,group,shove,stroke,path,round,oval,star,glow,linear,sample,ease,
  ink,pearl,azure,milk,beat,curve,band,soft,at,mark,wheel,sub} from './paper.mts'
import {fishBody,starts,plume} from '../../../src/construction/keeper/shoal.ts'
import type {Frame} from './timeline.mts'
import type {Voyage} from './camera.mts'
export const fishDefs=()=>linear('cash',[[0,'#ffffec'],[.143,'#fff697'],[.354,'#ffce33'],[.575,'#ff7422'],[.833,'#ed3833'],[1,'#922354']],.186,.861)
  +linear('tailfire',[[0,'#fffaa2'],[.32,'#ffc934'],[.482,'#ff7140'],[.878,'#cc2947'],[1,'#68215d']],.831,.427)
  +linear('sails',[[0,'#f7ffff'],[.24,'#b7fcf5'],[.62,'#48efe1'],[1,'#2267b6']],.317,.866)
  +linear('brightJet',[[0,'#ffef6a',0],[.6,'#fff19c',.671],[1,'#ff7c26',.497]])
  +glow('coinLight','#ffb937')+glow('dayLight','#ffffac')
const gold='#ffe969',white='#ffffdc',copper='#a12f2c',lilac='#81234f'
export function goldfish(t:number,phase:number,heading:number,big=true){
  const r=fishBody(t,phase,heading),f=r.pt,k=at(f),s=mark(f)
  const neck=op('#ffae26','#fe6949',.3+.31*Math.cos(.39*t))
  const fork=k('M-29 -3C-49 -12 -52 -34 -85 -23Q-67 -23 -65 -12C-80 -2 -76 11 -96 23C-69 32 -54 22 -40 6L-28 3Z','@tailfire',copper,1.935)
    +k('M-44 -6Q-62 -22 -78 -23Q-47 -30 -44 -6Z',milk)
    +k('M-40 1Q-75 26 -86 24Q-65 30 -40 1Z',pearl)
    +s('M-42 0L-63 -14M-46 1L-69 13',white,1.75)
  const sail=k('M-24 -7Q-25 -25 -51 -33Q-14 -44 12 -16L-2 -9Z','@tailfire',copper,1.88)
    +k('M-38 -33Q-12 -29 -3 -17Q-7 -35 -38 -33Z',white)
    +k('M-21 8 Q-19 23 -34 34Q-12 30 5 14L-9 7Z','@cash',copper,1.78)
  function wing(far:boolean){
    const line=(a:number):P[]=>sample(10,u=>{
      const p=sub(r.fin(u,true,far),r.center),q=sub(r.fin(u,false,far),r.center)
      return [lerp(p[0],q[0],a),lerp(p[1],q[1],a)+9*u*(1-u)]
    })
    return path(band(line(0),line(1)),'@sails',lilac,1.64)
      +stroke(curve(line(0)),white,2.16)+stroke(curve(line(.42)),white,1.143,.92)+stroke(curve(line(.827)),white,1.31,.92)
  }
  const side=k('M43 1 C38 -21 9 -31 -14 -17 Q-29 -7 -41 -6L-40 6 Q-32 6 -9 16 C11 28 34 19 43 1Z','@cash',lilac,2.328)
    +k('M41 4C28 21 7 19 -9 13L-31 4Q-13 11 3 6Q26 14 41 4Z',pearl)
    +k('M-38 -2 Q-23 -1 -12 -14C-11 -9 -11 -5 -8 -4 Q-2 -4 7 -16C6 -10 8 -6 12 -5Q9 11 -38 -2Z',neck)
    +s('M-27 -9 C-1 -29 28 -23 36 -8',white,2.788)
    +s('M39 6Q31 8 29 5',lilac,1.785)
  const scales=big?s('M-5 -12Q-17 -9 -8 -3M-18 -7Q-25 -4 -17 1M1 -17 Q-7 -14 0 -8M3 -8Q-4 0 5 1',white,1.55,.824)
    +repeat(6,i=>round(...f(-13-4.391*i,2.332-.341*i),2-i*.208,white)):''
  const gill=k('M13 -17C2 -1 9 8 17 15Q4 10 4 -2Q5 -13 13 -17Z',lilac)
    +s('M8 -18Q-5 2 12 15',white,2.31)
  const head=shove(...f(23.5,-5.446,5),round(0,0,10.82,white,copper,1.22)
    +round(.54,-.61,8.71,'@india',ink,1.421)+round(3,-4.29,3.1,white)+round(-2,2,1.12,azure))
  const etch=shove(...f(1,1.48,5),round(0,0,6.383,'@india',copper,1.206)
    +(big?wheel(5.688,9,3,t*2.713,gold,lilac,.718):'')+star(0,0,5.12,white))
  return fork+sail+wing(true)+side+scales+gill+wing(false)+head+etch
}
type Spark={t:number,solo?:boolean,index:number,z:number,p:P,angle:number,sign:number,size:number,phase:number,alpha:number,trace:P[]}
function swim(s:Spark){
  const {t,p:[x,y],size:k,angle,sign,phase,alpha,trace}=s
  if(k<=0||alpha<.004||x< -165*k||x>1920+165*k||y< -165*k||y>1080+165*k)return ''
  const body=goldfish(t,phase,16*Math.cos(phase+t*.132),k>1.021)
  const strand=trace.map(([u,v],i):P=>[u,v+i*.1*k*1.716])
  const streak=path(band(trace,strand),white,undefined,0,.674)+stroke(curve(trace),'#ffb742',3.16*k,.214)
    +repeat(6,i=>{
      const [x,y]=trace[i+1]!,a=phase+t*.35+i*2.1
      return star(x+6*k*Math.sin(a),y+5*k*Math.cos(a),k*(1.8+Math.sin(a)*2.17)**2*.254,white,.689)
    })
  const lit=round(0,0,130,'@coinLight',undefined,0,.832)+round(5,-4,71,'@dayLight',undefined,0,.578)
  const flare=star(7,-15,18.41,white,.473+.522*Math.sin(phase+t*.29)**2)
  return group('sunfish',streak+shove(x,y,lit+body+flare,angle,k*sign,1,k),'',alpha)
}
function route(t:number,index:number,path:(t:number)=>P,size:number,z:number,alpha:number,phase:number):Spark{
  const [u,v]=path(t-1),[h,g]=path(t+1),sign=h<u?-1:1
  return {t,index,p:path(t),phase,size,z,alpha,sign,angle:Math.atan2((g-v)*sign,Math.max(.5,Math.abs(h-u)))/rad,
    trace:sample(9,a=>path(t-(1-a)*6.541))}
}
export const fishFlight=([x,y]:P)=>(u:number):P=>{const k=beat(u)
    return [x+k([903,0],[912,-114],[922,-456],[931,-1091],[937,-1628]),
      y+k([903,0],[912,-267],[922,-409],[931,-219],[937,-172])]}
export const fishPass=(u:number):P=>{const k=beat(u)
    return [k([932,-825],[938,-232],[943,247],[949,958],[956,1739],[962,2257],[968,2808]),
      k([936,329],[940,381],[946,536],[950,492],[957,239],[963,163])]}
function launch(f:Frame,v:Voyage){
  const {t,d}=f,[x,y]=v.vent
  const sprays=starts(d.shoal).map(a=>{
    const b=plume(a,t)
    const p=(w:number):P=>{const {xy:[u,g]}=plume(a,w);return [x+u,y+g-5]}
    return route(t,a.index,p,a.size*b.scale*(.316+.719*ease(b.u,0,16)),b.p[2],b.alpha,a.phase)
  })
  // A larger fish banks toward the spectators. Carry the move over the
  // reverse angle at the next cut.
  const hero=fishFlight(v.vent)
  sprays.push(route(t,-1,hero,.094+3.592*ease(t,904,938),900,ease(t,903,907),2.1))
  return sprays.sort((a,b)=>a.z-b.z).map(swim).join('')
}
export function onLanding(f:Frame){
  const {t}=f
  const fast=fishPass
  const second=(u:number):P=>{const [x,y]=fast(u-5.76)
    return [x+57,y-215+112*Math.cos(.277*(u-939))]}
  return swim(route(t,1,second,1.27,37,soft(t,938,942,963,971),4.481))
    +swim(route(t,0,fast,4.42-1.216*ease(t,942,963),300,soft(t,935,938,962,966),2.1))
}
export function east(f:Frame,front:boolean){
  const {t,d}=f
  const r=stream(front?7294:4542)
  const school=range(front?7:d.shoal,i=>{
    const phase=r()*tau,x=r()*2870-711,y=214*(r()-.5),period=8.3+r()*7.26,speed=front?period*2:period
    const k=front?.719+.673*r():.163+.37*r()
    const arc=(u:number):P=>{
      const a=x+(u-1003)*speed
      const h=front?1009-.287*a+158*Math.sin(a*.0053+1.077):377-.116*a+182*Math.sin(a*.0041-1.823)
      return [a,h+y+24*Math.sin(phase+u*.166)]
    }
    const fish=route(t,i,arc,k,k,front?.894:.844,phase)
    const [u,v]=fish.p
    // Leave the pair, the dial and the eye clear.
    if(front)fish.alpha*=ease(u,712,1032)*ease(v,414,553)
    return fish
  })
  return school.sort((a,b)=>a.z-b.z).map(swim).join('')
}
export function jet(f:Frame,v:Voyage){
  const {t}=f,r=stream(2810)
  const [x,y]=v.vent
  const intensity=soft(t,867,883,916,939)
  const cone=repeat(22,i=>{
    const w=(r()-.59)*1.3,up=(218+342*r())*(.238+.78*intensity)
    const c=sample(19,u=>[x+(u**1.76*up*w)+9*Math.sin(t*.34+i+6.2*u)*u,y-u*up] as P)
    const d=c.map(([x,y],j)=>[x-3-(j/19)**1.821*71,y] as P)
    return path(band(c,d),'@brightJet',undefined,0,.181)
      +stroke(curve(c),i%4?white:gold,1.46,.381)
  })
  const drops=repeat(223,i=>{
    const u=(r()+t*(.013+.019*r()))%1,amp=61+r()*457,dx=r()-.543
    const ax=x+dx*u*u*amp*2.8,ay=y-amp*(u*2.82-1.886*u*u)
    const m=1.35+11*r()**4,a=Math.sin(u*3.14)
    return round(ax,ay,m*8,'@coinLight',undefined,0,.569*a)+(i%3?
      round(ax,ay,m,white,undefined,0,a):star(ax,ay,m*4.14,white,a))
  })
  const heat=round(x,y-66,412,'@coinLight',undefined,0,.986)+oval(x,y-175,123,266,'@dayLight',.747)
    +oval(x,y-11,191,41,'@dayLight')+star(x,y,148,white,.773,1.223)
  return group('exhale',heat+cone+drops,'',intensity)+launch(f,v)
}
