/** The brass window is close to the stage. The light beyond it has three
 * distances, so a changed camera cannot drag the stars with the masonry. */
import {type P,pt,xy,group,path,rect,round,oval,shove,rim,arc,rotate,stroke,
  repeat,star,stream,tau,milk,linear,radial,glow} from '../wind/ink.mts'
import {clamp,lerp} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import type {Frame} from './score.mts'
import {bells} from './timeline.mts'
import {town,reflections} from './town.mts'
const tide='#92ffeb',salt='#feffe9'
export const blueHour=()=>reflections()+
  linear('night',[[0,'#090b2e'],[.171,'#102658'],[.381,'#155689'],[.524,'#457da4'],[.671,'#9b729e'],[.739,'#e2827d'],[.83,'#f9a563'],[1,'#622c62']])
  +radial('lagoon',[[0,'#69fff3',.891],[.295,'#29ddf6',.448],[.566,'#1abde8',.24],[.78,'#2874be',.073],[1,'#1555bc',0]])
  +radial('fire-side',[[0,'#ffdc8d',.97],[.186,'#ffb157',.87],[.494,'#ff6d44',.57],[.762,'#ff734c',.184],[1,'#ec344f',0]])
  +linear('night-cloud',[[0,'#193e70'],[.561,'#304f83'],[.86,'#876aaa'],[1,'#ecc393']])
  +linear('lit-cloud',[[0,'#b2dcf1',0],[.436,'#deffff',.559],[1,'#ffffff',0]],1,0)
  +linear('polar',[[0,'#42d2eb',0],[.18,'#63e9ea',.257],[.633,'#25dfdf',.614],[.921,'#62c9ff',.234],[1,'#6ddcff',0]],1,.219)
  +linear('core-light',[[0,'#fcffea'],[.53,'#fff9be'],[1,'#ffc875']])
  +glow('warm-star','#ffd36a')+glow('white-spark','#feffff')

export const twinkle=(t:number,at:number,span:number)=>Math.exp(-(((t-at)/span)**2))
export const nightfall=(t:number)=>bells.reduce((q,b,i)=>q+ease(t,b+3,b+57)*[.046,.095,.115,.228,.155,.361][i]!,0)
function points(t:number,dx:number,night:number,near:boolean){
  const r=stream(271068)
  const starfield=repeat(407,i=>{
    const x=r()*2198-140,y=r()*656,p=r()*tau,v=1.394*r()**2+.417
    const a=(.53+.46*Math.sin(p+t*(.021+.016*r()))**2)*(1-.71*clamp((y-417)/211))
    const col=i%4?i%3?salt:tide:'#ffcc79'
    if(i%17)return round(x,y,v,col,undefined,0,a)
    return round(x,y,21,i%2?'@white-spark':'@lagoon',undefined,0,a*.618)
      +star(x,y,3.15*v,col,a)+round(x,y,v,salt)
  })
  const lace=repeat(4,k=>{
    const start=k*554-149
    const pts:P[]=Array.from({length:8},(_,i)=>[start+i*76+r()*31,74+r()*194])
    return stroke('M'+pts.map(xy).join('L'),'#b1fbff',.974,.32)+pts.map(([x,y],i)=>
      round(x,y,i%3?2.342:3.087,i%3?tide:milk)+round(x,y,13.24,'@cool-dust',undefined,0,.577)).join('')
  })
  return shove(dx,0,group('sky-net',lace,'',night*.56)+starfield,0,1,(near?.26:.481)+night*(near?.356:.46))
}
function curtains(f:Frame,night:number,x:number){
  const {t}=f
  const shift=Math.cos(.009*t)*55,advance=Math.sin(.014*t)*39
  const streamers=repeat(5,i=>{
    const a=Math.cos(i-t*.014)*13
    const x0=811+shift+i*33
    const outline='M-290 229 Q253 '+(641+a)+' '+pt(x0,188+advance)
      +' T2234 124 L2184 -200 Q1643 -337 '+pt(x0+95,73+a)+' Q194 625 -310 -98Z'
    return shove(-27*i+46,24*i,path(outline,'@polar',undefined,0,.128)+
      stroke('M-397 183 Q253 '+(641+a)+' '+pt(x0,188+advance)+' T2234 124','@polar',1.26,.22))
  })
  const streak=(y:number,r:number)=>shove(x,y,
    path('M-730 83 Q-374 -63 0 -5T 717 -36 Q382 91 0 22 T-730 83Z','@polar'),-6,r,.229)
  return group('moving-sky',streamers+streak(233+shift,1.102)+streak(213+shift,1.37),'',night*.943)
}
function clouds(t:number,x:number,h:number,night:number){
  const r=stream(2702)
  const drifts=repeat(17,i=>{
    const sx=i%2?1:-1
    const u=x+sx*(299+r()*816)+t*(.026+.049*r())
    const y=h-21-r()*308
    const a=.14+r()*.264
    const shell='M-324 5C-281 3 -191 -4 -134 -6Q-91 -35 -63 -19C-19 -53 35 -37 51 -22Q73 -22 98 -11Q185 -17 218 2Q-139 15 -324 5Z'
    const edge=path('M-326 5Q-73 7 217 2Q-68 17 -326 5Z','@lit-cloud')
    const cloud=path(shell,'@cloud',undefined,0,.78)+path(shell,'@night-cloud',undefined,0,night)+edge
    return shove(u,y,cloud,1.4*sx,sx*(r()+.616),a,.49+r()*.786)
  })
  const wisps=repeat(27,i=>oval(2051*r()+t*.031,h-147*r(),21+r()*141,.56+1.81*r(),i%2?'#ffc974':'#fda7a6',.274))
  return drifts+wisps
}
function clockMoon(f:Frame,x:number,y:number,night:number){
  const {t}=f
  const r=59.4
  const light=round(0,0,294,'@lagoon',undefined,0,.667)+round(0,0,176,'@cool-dust',undefined,0,.312)
  const orbit=rotate(t*.091,rim(98,tide,1.32,.486)+rim(102,tide,.74,.52)
    +repeat(60,i=>rotate(6*i,stroke(i%5?'M0 -90V-93':'M0 -85V-94',i%15?'#89ebe8':milk,i%5?1.094:2.281,.72)))
    +repeat(6,i=>rotate(i*60,round(0,-100,3.44,milk)+star(0,-100,9,milk,.697))))
  const glass=round(0,0,r,'#1a4374',milk,1.24,.82)
  const crescent=path('M-24 -54A59.4 59.4 0 1 0 58 12 A54.5 54.5 0 0 1 -24 -54Z','@core-light')+
    stroke(arc(63,145,256),milk,.989,.893)
  const flame=star(21,-16,14,salt,.86+.112*Math.cos(t*.095))
    +round(21,-16,32,'@white-spark',undefined,0,.34)+star(36,-31,4,milk)
  const lamps=repeat(2,i=>rotate(i*180,stroke('M-61 0 H-100 M-107 0H-166',tide,1.06,.573)
    +round(-121,0,4.55,tide)+star(-175,0,6.93,milk)))
  return shove(x,y,light+lamps+orbit+glass+crescent+flame,-11+4*Math.cos((t-410)*.018),.936,night)
}
function heat(x:number,y:number,t:number,night:number){
  const r=stream(17821),d=72-15*night
  const rays=repeat(23,()=>rotate(r()*360+(t*.087),
    path('M0 0L-26 -614L19 -621Z',milk,undefined,0,.009+.027*r())))
  const sun=round(0,0,570,'@halo',undefined,0,.831)+round(0,0,d,'#ffffc9')+round(0,0,d*1.978,'@warm-dust',undefined,0,.55)
  return oval(x,y,1234,714,'@sky-heat',.96-night*.441)
    +oval(x,y,672,502,'@sunrise',.906-.478*night)
    +shove(x,y,sun+rays,0,1,1-night)
}
function distantLights(f:Frame,night:number,near:boolean){
  const r=stream(95871),{t}=f
  return repeat(near?65:36,i=>{
    const x=-125+r()*2167+f.azimuth*5.976
    const y=418+r()*777
    const w=(.582+r()*.821)*(near?47:21)
    const cold=i%4===1
    const phase=tau*r()
    const alpha=(.43+.265*night+.34*Math.sin(phase+t*.042)**2)*ease(y,407,860)
    return shove(x,y,round(0,0,w*2.781,cold?'@lagoon':'@wake-lamp',undefined,0,.331)
      +round(0,0,w,cold?'#b5ffec':'#ffdf94',undefined,0,.156)+rim(w,cold?tide:milk,1.349,.124),0,1,alpha)
  })
}

export function panorama(f:Frame){
  const {t,id,azimuth,cx,cy}=f,near=!['flight','catch','six'].includes(id)
  const night=nightfall(t)
  const dx=azimuth*6.564-(cx+1.554)*21.6
  const u=964+dx
  const y=746+(cy-6.655)*76+(near?85:0)+Math.sin(t*.019)*3.225+f.elevation*6
  const sky=rect(0,0,1920,1080,'@sky')+rect(0,0,1920,1080,'@night',undefined,0,0,night)
  const dy=lerp(351,398,ease(t,12,206))
  const sunY=dy+(y-763)*.49+night*327
  const rose=heat(u,sunY,t,night)
  const moonHeight=lerp(511,189,ease(t,342,475))
  const moon=clockMoon(f,u,moonHeight+16*(cy-6.58),ease(t,353,437)*(near?.379:.971))
  const galaxy=curtains(f,night,u)+points(t,dx*.564,night,near)
    +oval(u,348,1112,441,'@lagoon',night*.554)+clouds(t,u,y-128,night)
  const city=town(f,u,y,night,near)
  const haze=oval(u,y-56,1221,222,'@fire-side',near?.561:.329)
  const veil=near?rect(0,0,1920,1080,'@stained',undefined,0,0,.661)+oval(u+.398*dx,483,1193,745,night>.84?'@lagoon':'@sky-heat',.531):''
  return group('harbour',sky+galaxy+rose+moon+city+haze+veil+distantLights(f,night,near))
}
