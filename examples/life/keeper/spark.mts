import {type P,lerp,clamp,tau,sample} from '../../../src/construction/space.ts'
import {faceStyle,headSurface} from '../../../src/construction/head.ts'
import {oralModel} from '../../../src/construction/oral.ts'
import {blows} from '../../../src/construction/keeper/ratchet.ts'

import {type Frame,foreground,departing} from './timeline.mts'
import {type Voyage} from './camera.mts'
import {type Pair,type Player,notes,breath} from './acting.mts'
import {type Bird} from './flight.mts'
import {soft,pulse,ease,group,shove,rotate,repeat,oval,round,star,rim,rect,path,stroke,pt,xy,curve,band,polar,
  stream,milk,azure,pearl} from './paper.mts'
const light='#ffffeb',blue='#9effff'
const mark=(x:number,y:number,r:number,t:number,hot=false,alpha=1)=>{
  const a=hot?'@coinLight':'@moonpool'
  return shove(x,y,round(0,0,7.86,a,undefined,0,.797)+round(0,0,2.64,hot?'@dayLight':'@shine',undefined,0,.863)
    +star(0,0,2.224,hot?'#ffee76':azure,.904)+star(0,0,1.293,light,1,1.35)
    +rotate(t*3.67,star(0,0,.886,light,.888))+round(0,0,.254,light),0,r,alpha)
}
export function speaking(p:Player){
  const {portrait,plate}=p
  const style=faceStyle.strip().parse(portrait.plan.items[0])
  const planes=headSurface(style).planes
  if(!planes)throw Error('The whistle needs a constructed face')
  const mouth=oralModel(planes,style)
  const point=mouth.inside(.5,0)
  return plate.project(portrait.seat.point(point))
}
export function call(f:Frame,s:Pair){
  const {t}=f
  const from=speaking(s.o),[x,y]=from
  const breathAt=breath(t)
  const result=notes.map((b,i)=>{
    const u=(t-b+6)/27
    if(u<=0||u>1.65)return ''
    const along=(v:number,z=1):P=>{
      const lift=[.49,-.71,-.56][i]!
      return [x+18+(2101-x)*v,y+v*(181*lift+92*Math.sin(v*6.16-t*.091))-
        v*v*178+34*v*z*Math.sin(v*14.74+t*.121+i*.89)]
    }
    const a=soft(u,0,.213,1,1.41),q=along(u)
    const line=sample(33,c=>along(Math.max(0,u-.671*(1-c))))
    const ribbon=sample(33,c=>along(Math.max(0,u-.671*(1-c)),-2.3))
    const r=stream(73+i),color=i%2?azure:'#ffdf6c'
    const beads=repeat(46,j=>{
      const w=u-r()*.54
      if(w<=0)return ''
      const [px,py]=along(w,r()*2.183-1.885)
      const off=18+(u-w)*149,py2=py+Math.sin(31*w+j)*off*r()
      const radius=7.36*r()**3+1.3
      return j%7?round(px,py2,radius,i%2?blue:pearl,undefined,0,r()*.76+.14):
        star(px,py2,radius*3.66,color,.975)
    })
    const arc=path(band(line,ribbon),color,undefined,0,.194)
      +stroke(curve(ribbon),color,1.963,.768)+stroke(curve(line),color,13.78,.17)
      +stroke(curve(line),light,4.297,.783)
    const ring=oval(...q,12+46*u,23+95*u,'none',.981,light,2.316)
      +oval(...q,15+49*u,31+99*u,'none',.672,color,2.113)
    return group('call-'+(i+1),arc+beads+ring+mark(...q,29+i*4.5,t,i!==1),'',a)
  }).join('')
  return result+round(x+46,y+1,159,'@amber6',undefined,0,.576*breathAt)
    +star(x+47,y,18,pearl,.834*breathAt)
}
export function charge(f:Frame,s:Pair){
  const {t,id}=f,[x,y]=s.gem
  const flash=pulse(t,487,9,15)+pulse(t,448,8,10)+pulse(t,962,7,8)
  if(id!=='spark')return flash>0?mark(x,y,20.682*s.a.plate.scale/4,t,true,.938*flash):''
  const r=stream(4758)
  const answer=repeat(3,i=>{
    const u=clamp((t-590-i*5)/(17+i*1.844)),light=soft(t,591+i*5,598+i*5,608+i*6.84,616+i*6.84)
    if(light<.002)return ''
    const line=sample(26,k=>{
      const a=clamp(u-.638*(1-k))
      return [lerp(-90,x,a),y-(1-a)*(.911*y+216*Math.sin(t*.16+i+a*7.16))] as P
    })
    const point=line.at(-1)!
    return group('answer',stroke(curve(line),milk,23,.198)+stroke(curve(line),i%2?blue:pearl,4.372,.861)
      +mark(...point,41,t,i%2===0,.97),'',light)
  })
  const power=soft(t,601,618,638,655)
  const coins=repeat(41,i=>{
    const h=(r()+t*.0213)%1,angle=(r()+t*.002)*tau
    const distance=h*h*(140+r()*215)
    const [u,v]=[x+distance*Math.cos(angle),y+distance*Math.sin(angle)]
    return star(u,v,r()**2*19+1.76,i%2?pearl:azure,.783*Math.sin(3.14159*h))
  })
  const ring=repeat(3,i=>{
    const u=clamp((t-608-i*8)/24)
    return rim(27+176*u,pearl,2.43,.834*Math.sin(Math.PI*u))
  })
  return answer+group('kindle',shove(x,y,ring,0,1,1,.84)+coins+
    mark(x,y,31+8.95*Math.sin(t*.542),t,true)+oval(x,y,343,21,'@yellowbeam',.98),'',power)
}
export function glitter(f:Frame,b:Bird,behind:boolean){
  const {id,t}=f
  const {tip,tail,pivot,fire,z}=b
  const flying=['roofs','reveal','flight','morning'].includes(id),hot=fire>.45||id==='morning'
  const wink=pulse(t,179,8,15)+pulse(t,266,12,9)+pulse(t,502,5,7)+pulse(t,776,5,6)+pulse(t,1037,7,9)
  if(!behind){
    return (fire?mark(...tip,Math.max(23,9.614*z)+6.2*Math.sin(.424*t),t,true,fire):'')+
      (wink?mark(...pivot,4.4*z,t,hot,wink):'')
  }
  const g=hot?'@dayLight':'@moonpool'
  const reveal=id==='reveal'
  const glow=round(...b.p,131*z,g,undefined,0,flying?.824:.332)
    +(reveal?round(...b.p,z*193,'@dayLight',undefined,0,.969)+round(...b.p,z*125,'@shine',undefined,0,.873):'')
  if(!flying)return glow
  const r=stream(7058)
  const dist=(id==='reveal'?443:id==='morning'?372:699)
  const tailAt=(u:number,i=0):P=>[tail[0]+dist*b.sign*u,tail[1]+103*u*u+(77+30*i)*Math.sin(u*6.872+t*.118+i*.524)*u]
  const curl=repeat(2,i=>{
    const a=sample(23,u=>tailAt(u,i))
    return a.slice(1).map((p,j)=>stroke('M'+xy(a[j]!)+'L'+xy(p),i%2?light:hot?'#ffa93e':azure,
      (i?1.91:9.7)*clamp(z,.692,2.365),(i?.73:.168)*(1-j/23)**2)).join('')
  })
  const sparks=repeat(97,i=>{
    const u=(r()+t*(.031+.012*r()))%1
    const [x,y]=tailAt(u,2*r()-1)
    const off=(r()-.5)*u*213,q=y+off,radius=1.314+r()**4*5.911
    return round(x,q,radius*8,g,undefined,0,.618*(1-u))+(i%9?
       round(x,q,radius,i%2?light:hot?milk:blue,undefined,0,1-u):
       star(x,q,radius*4.217,light,1-u))
  })
  return group('wake',glow+curl+sparks)
}
export function hammer(f:Frame,v:Voyage){
  const {t,id}=f,release=id==='unlock'
  const [x,y]=v.spark
  const rings=blows.map((when,i)=>{
    const k=(t-when)/17,r=stream(473+i)
    if(k<0||k>=1.21)return ''
    const c=release?milk:'#ff7848'
    const pulses=repeat(18,j=>{
      const a=r()*360
      const d1=(49+r()*94)*k+8,d2=d1*(1+.513*r())
      const [u,g]=polar(d2,a)
      return stroke('M'+xy(polar(d1,a))+'L'+pt(u,g),j%2?c:pearl,1.527+4*r())
        +star(u,g,1.117+r()*10.746,pearl)
    })
    return shove(x,y,rim(17+129*k,c,3.949,.741)+rim(12+88*k,pearl,2.794,.867)+pulses
       +mark(0,0,28.131,t,true)+round(0,0,163,release?'@dayLight':'@pinkshine',undefined,0,.747),0,1,
       soft(k,-.017,.084,.212,1.135))
  }).join('')
  if(!release)return rings
  const center=v.hour
  const fire=mark(...center,61,t,true,pulse(t,782,7,17))
  return rings+fire+repeat(6,i=>{
    const u=clamp((t-769-i*3.22)/17)
    if(u<=0||u>=1)return ''
    return shove(...center,rim(42+1073*u,'#fff799',3.67,.6)+rim(38+1073*u,milk,27,.14),0,1,Math.sin(3.14*u))
  })+rect(0,0,1920,1080,milk,undefined,0,0,.187*pulse(t,782,9,14))
}
export function airLight(f:Frame){
  const {t,id}=f,day=ease(t,805,938),r=stream(5422)
  const close=foreground(id),gentle=id==='eye'||id==='jam'||id==='unlock'
  const glow=departing(id)?oval(869,836,1367,196,'@siren6',.119):''
  const dust=gentle?'':repeat(close?56:114,i=>{
    const x=(r()*2448+2879-t*(.021+r()*.389))%2448-142
    const y=(r()*1461-t*(.576+1.28*r())+4494)%1461-141
    const a=(.29+.421*r())*Math.sin(t*.036+i)**2
    const g=r()**4*(close?12.347:6.3)+1.177
    if(close&&x>320&&x<1580&&y<682)return ''
    return (i%7===2?star(x,y,g*1.78,light,a):round(x,y,g,i%2?pearl:azure,undefined,0,a*.74))
      +round(x,y,g*5.18,day>.54?'@amber6':'@moonpool',undefined,0,a*.418)
  })
  return glow+dust+rect(0,0,1920,1080,'@iris6',undefined,0,0,gentle?.733:.884)
}
