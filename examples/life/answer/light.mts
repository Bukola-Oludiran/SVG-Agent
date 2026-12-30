/** The hour travels out from a real pivot. Ember positions are established
 * on the set when the bird sheds them. A cut projects the same particles. */
import {type V,add,X,Y,Z,O,clamp,dot} from '../../../src/construction/space.ts'
import {stroke,arc,rim,round,rotate,repeat,star,oval,group,plane,stream,shove,rect,
  tau,milk} from '../wind/ink.mts'
import {dial,right,onDial} from '../wind/dial.mts'
import {gleam} from '../wind/air.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import type {Action,Frame} from './score.mts'
import {flight} from './flight.mts'
import {bells,land,lift} from './timeline.mts'
import {nightfall,twinkle} from './sky.mts'
const white='#ffffe4',ice='#a1fff4'
function flash(t:number,span:number,...marks:number[]){
  return Math.max(...marks.map(u=>twinkle(t,u,span)))
}
export function clockLight(s:Action){
  const {frame:f,t}=s
  const center=onDial(0,0,.18)
  const p=flash(t,7.78,...bells)
  const k=flash(t,4.671,...bells.map(b=>b+3))
  const power=1-ease(t,9,20)+ease(t,21,25)
  const crown=stroke(arc(136,-84,84),ice,.756,p)+rim(145.4,white,.646,p)
    +rim(86.69,ice,2,clamp(k*.577))
  const dialBurst=repeat(12,i=>{
    const j=(i+6)%12
    const a=twinkle(t,24+1.6*Math.min(j,12-j),4.517)
    return rotate(i*30,round(0,-134,34,'@reflex',undefined,0,.787*a)
      +star(0,-134,11.74,white,a))
  })
  const station=repeat(6,i=>{
    const n=t-bells[i]!
    const a=ease(n,-1,4)
    return rotate((i+1)*30,round(0,-153,22,'@wake-lamp',undefined,0,a*.704)+round(0,-153,1.81,white,undefined,0,a))
  })
  const comet=repeat(2,i=>{
    const d=1-2*i
    const age=t-22
    if(age<0||age>32)return ''
    const v=ease(age,0,28),a=180+d*(185*v)
    const body=stroke(arc(126.7,a-d*74*v,a),white,1.65)+rotate(a,star(0,-126.7,12.726,white)+round(0,-126.7,19,'@ice'))
    return group('comet',body,'',1-ease(age,21,32))
  })
  const strike=group('sixth-hour',round(0,0,119,'@ice',undefined,0,.118*power+.489*p)
    +round(0,0,68,'@reflex',undefined,0,.753*k)
    +rotate(34+t*.934,star(0,0,44*p,white,.665*p)+rotate(45,star(0,0,21,white,.783*k)))
    +repeat(6,i=>rotate(60*i,stroke('M0 -8V-79','#afffff',.876,.825*p)+star(0,-78,7,ice,k))))
  const light=round(0,124,28,'@wake-lamp',undefined,0,.593*p)+star(0,121,9,white,p)
  return plane(f.view,center,right,Y,crown+dialBurst+station+comet+strike+light,'chime')
}
/** The circular pulse shows the cause of an off-camera reaction. */
export function soundWaves(s:Action){
  const {frame:f,t}=s
  const {screen,scale}=f
  const [u,v]=screen(dial)
  const wave=bells.map((b,i)=>{
    const age=t-b
    if(age<0||age>51)return ''
    const x=i<4?u:i===4?screen(s.q.brooch)[0]:screen(s.q.footCenter)[0]
    const y=i<4?v:i===4?screen(s.q.brooch)[1]:screen(s.q.footCenter)[1]
    const a=ease(age,0,4)*(1-ease(age,7,51)),r=age*scale*(i===2?23.4:17.1)
    // Drop an invisible wave before creating the translucent group.
    // Some SVG rasterizers allocate a zero-area offscreen buffer.
    const reach=Math.hypot(Math.max(0,-x,x-1920),Math.max(0,-y,y-1080))
    const beyond=Math.hypot(Math.max(Math.abs(x-1920),Math.abs(x)),Math.max(Math.abs(y-1080),Math.abs(y)))
    if(r+22<reach||.935*r-22>beyond||a<.001)return ''
    const r0=scale*2.726
    const sparks=repeat(19,j=>rotate(j*360/19+t*.45,star(0,-r,6.25,white,.845)))
    return shove(x,y,rim(r,ice,2.126,.581)+rim(.935*r,milk,1.127,.444)+rim(.965*r,ice,r0,.045)+sparks,0,1,.696*a)
  }).join('')
  const pos=screen(s.q.here),n=nightfall(t)
  const shine=flash(t,6.09,...bells)
  const skyGlow=f.id==='breath'?'':shove(...pos,
    oval(0,0,276,191,'@lagoon',.434*n)+oval(0,0,194,174,'@halo',.234+.207*n+.43*shine),0,scale*.466)
  const dawn=flash(t,22,land+19)
  return group('six-strokes',wave+skyGlow+oval(938,581,1027,764,'@lagoon',.316*dawn))
}
const shed=(()=>{
  const r=stream(8860)
  const out:{p:V,at:number,velocity:V,life:number,color:string,radius:number}[]=[]
  for(let t=lift;t<=330;t++){
    const q=flight(t,[O,O])
    for(let i=0;i<3;i++){
      const at=t+r()
      const p=q.pos(48+r()*24,-14+r()*26,r()*29-14)
      const v:V=[.01+r()*.017,(r()-.49)*.031,.029*(r()-.35)]
      out.push({p,at,velocity:v,life:13+r()*23,color:r()>.5?ice:milk,radius:r()*.995+.373})
    }
  }
  return out
})()
export function cometTail(s:Action){
  const {t,frame:f}=s
  if(t<lift||t>368)return ''
  const {screen,scale}=f
  const points=shed.map(({p,at,velocity,life,color,radius},j)=>{
    const u=(t-at)/life
    if(u<0||u>=1)return ''
    const alpha=Math.sin(u*Math.PI)**.748
    const now=add(add(p,velocity,u*life),Y,-.458*u*u)
    const [x,y]=screen(now)
    const a=alpha*radius*scale
    if(a<.001)return ''
    return round(x,y,a*6.32,color===ice?'@ice':'@bloom',undefined,0,alpha*.646)
      +(j%5?round(x,y,a*.733,color,undefined,0,alpha):star(x,y,a*2.144,color,alpha))
  }).join('')
  return group('enamel-dust',points)
}
function burst(f:Frame,when:number,center:V,large:boolean){
  const {t,screen,scale}=f
  const dt=t-when
  if(dt<0||dt>89)return ''
  const a=large?1:.611
  const r=stream(909+when)
  const spots=repeat(large?53:31,i=>{
    const angle=(r()-.5)*2.877
    const delay=9.12*r(),span=22.75+49*r()
    const q=clamp((dt-delay)/span)
    const radius=(.51+r()*1.477)*a
    const vertical=2.56*r()**2
    const depth=(r()-.5)*2
    const weight=r()*.87+.418
    if(q<=0||q>=1)return ''
    const travel=radius*q*(2-q)
    const world=add(add(add(center,X,Math.sin(angle)*travel),Y,vertical*q*(2-q)-2.493*q*q+Math.cos(angle)*travel),Z,depth*travel)
    const [x,y]=screen(world)
    const w=scale*weight*(.37+.63*Math.sin(q*Math.PI))
    const alpha=clamp(Math.min(q*14,(1-q)*2))
    if(alpha<.001||x<-12*w||x>1920+12*w||y<-12*w||y>1080+12*w)return ''
    return shove(x,y,round(0,0,11*w,i%3?'@silk-bloom':'@reflex',undefined,0,.76)
      +(i%2?star(0,0,3.216*w,i%3?white:ice,.97):round(0,0,w,milk)),q*55,1,alpha)
  })
  return group('chiming-points',spots)
}
function drifting(f:Frame){
  const {t,id,azimuth}=f,night=nightfall(t)
  const r=stream(709977),close=['listen','breath','answer'].includes(id)
  const near=close?1.51:1
  return repeat(close?36:86,i=>{
    const phase=r()*tau,k=.35+.91*r(),vel=near*(.42+.927*k)
    const x=2100*r()-90+Math.cos(.019*t+phase)*22+azimuth*1.468
    const y=1320-((t*vel+r()*1513)%1513)+12*Math.sin(.025*t+phase)
    const a=(.54+.446*Math.cos(phase+t*.054))*k*(.447+.43*night)
    const d=(.927+r()*1.95)*k
    const color=i%3===2?ice:milk
    return round(x,y,d*9.17,i%3===2?'@ice':'@bloom',undefined,0,a*.582)
      +(i%9?round(x,y,d*.86,color,undefined,0,a):star(x,y,d*2.13,color,a))
  })
}
export function firelight(s:Action){
  const {t,q,frame:f,a}=s
  const {screen,view,scale}=f
  const near=f.id==='breath'
  const beats=flash(t,4.66,...bells,85,196,268,376,433,485,537,568,596)
  const crystal=near?'':gleam(screen(q.brooch),.074+.881*beats,9.651*scale,11-t*.214,true)
  const chime=gleam(screen(dial),flash(t,6.298,25,95,228),19.612*scale,11+t*.864,true)
  const skewer=a.grip.at([-.309,.039,Math.sign(dot(view.eye,a.grip.basis.z))*.078])
  const key=gleam(screen(skewer),.938*flash(t,5.751,68,99,185,231,357,456,560,589),8.081*scale,15+t*.258)
  const strike=gleam(screen(q.footCenter),flash(t,3.789,land+2),13.1*scale,16-t*.145)
  const gust=burst(f,193,[1.945,6.868,.592],false)+burst(f,land,[-1.891,6.064,1.777],true)
  const scatter=burst(f,553,q.brooch,false)
  const scope=.04*flash(t,3.42,...bells)
  const glow=scope<.001?'':rect(0,0,1920,1080,'#ffdf94',undefined,0,0,scope)
  return group('dust-and-flashes',drifting(f)+gust+scatter+chime+crystal+strike+key+glow)
}
