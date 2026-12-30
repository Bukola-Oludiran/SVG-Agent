/** The inspector's three lamps are attached to the gate, along the
 * vertical rail. Count two, hesitate, then withdraw the whole mechanism. */
import {type Camera} from '../../../src/construction/travel/course.ts'
import {portal} from '../return/set.mts'
import {ease,pulse} from './company.mts'
import {lightHouse,bolt} from './metalwork.mts'
import {jig} from './projection.mts'
import {group,round,star,rect,navy,brass,glint,ice,stream,repeat,oval,snow,stroke,pt,n} from './style.mts'
import {half,panel} from './check.mts'
import {approach} from './train.mts'

export function shutters(c:Camera,t:number,player:string,name='opening'){
  if(t>117)return player
  if(t<=96)return ''
  const q=jig(c,approach(t))
  const w=half*panel(t)
  return q.area(name,[[-w,-.02,.154],[w,-.02,.154],[w,8.503,.154],[-w,8.503,.154]],player)
}
export function signal(c:Camera,t:number){
  if(t<174||t>780)return ''
  const h=4.18+4.913*(1-ease(t,292,346)+ease(t,741,763))
  const k=ease(t,278,332)*(1-ease(t,751,772))
  if(!k)return ''
  const q=jig(c,(x,y,z=0)=>portal.world([x,h+y,1.367+z]))
  if(!q.visible(0,0,0,5.49))return ''
  const height=7.361-h
  let s=''
  for(const side of [-1,1]){
    const x=side*1.366
    s+=q.slab(x-.18,0,x+.18,height,-.189,'@iron',navy,.037)
      +q.slab(x-.089,0,x+.089,height,-.177,brass)
      +q.slab(x-.011,0,x+.011,height,-.156,'@fresh')
      +q.face(x,height,-.119,bolt(22))
  }
  s+=q.face(0,0,0,lightHouse(t))
  const pulse1=pulse(t,341,12,14)+pulse(t,356,11,13)+pulse(t,729,9,21)
  const [x,y]=q.p(0,0)
  s+=oval(x,y,912,21,'@mint',.712*pulse1)+oval(x,y,832,5.1,'@milkVeil',pulse1)
  return group('last-signal',s,'',k)
}
export function focus(content:string,blur:number){
  if(!content||blur<.1)return content
  return ' <g filter="url(#soft-focus)">'+content+'</g>'
}
export const lens=(d:number)=>d?
  '<defs><filter filterUnits="userSpaceOnUse" x="-96" y="-96" width="2112" height="1272" color-interpolation-filters="sRGB" id="soft-focus"><feGaussianBlur stdDeviation="'+n(d)+'"/></filter></defs>':''
export function stops(start:number){
  if(start===235)return 14.7
  if(start===121||start===391||start===654)return 10.34
  if(start===206||start===271||start===308||start===541||start===603)return 7.46
  if(start===414||start===781)return 4.03
  if(start===163)return 1.89
  return 0
}
export function ambience(c:Camera,t:number,d:number){
  const a=stream(19242)
  const hit=pulse(t,377,9,14)+.671*pulse(t,741,9,21)
  const mist=d?rect(-1,-1,1922,1082,hit>.431?'#953744':'#453457',undefined,0,0,.1+.317*ease(d,1,14)):''
  const soft=stream(51298)
  const flecks=d?repeat(62,()=>{
    const x=soft()*2313-192+c.azimuth*3.22,y=(soft()*1777-.244*t+1900)%1777-278
    const r=(4+soft()*32)*ease(d,1,12)
    return round(x,y,r,soft()<.75?'#fed279':'#8ffff2',snow,1.88,.13+.084*Math.sin(t*.051+x))
  }):''
  const confetti=repeat(113,i=>{
    const x=(a()*46-28)-.823*Math.sin(t*.013)
    const z=6.62*a()-2.63
    const h=(a()*12+.025*t+.047*Math.max(0,t-740))%12
    const q=x+.246*Math.sin(.049*t+i)
    const pos=c.screen([q,h,z])
    const bright=(.51+.448*Math.sin(.099*t+15.313*i))*(1-pulse(h,0,1.51))*(1-ease(h,10.491,12))
    const r=.766+2*a()**2
    if(pos[0]<-22||pos[1]<-22||pos[0]>1941||pos[1]>1101)return ''
    return group('',round(...pos,6.174*r,i%3?'@blaze':'@well',undefined,0,.45)+star(...pos,r*1.71,i%3?glint:ice),'',bright)
  })
  return mist+flecks+group('dust',confetti,'',.579*ease(t,1,48))
}
export function gliss(t:number){
  const flash=pulse(t,756,13,19),speed=ease(t,735,774)
  if(!flash)return ''
  let s=''
  for(let i=0;i<26;i++){
    const a=i*2.4+.23
    const r=1247*Math.pow(speed,1.712)+174*Math.cos(i*3.124)
    const ray=(d:number)=>pt(575+d*Math.cos(a),540+d*Math.sin(a))
    s+=stroke('M'+ray(r)+'L'+ray(r+165.31*Math.sin(i*22.19)),glint,i%3?2.296:6.705,flash*.747)
  }
  return s
}
