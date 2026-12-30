/** The star remains a drawing in space through the cut to the lamp.
 * A trail is a short history of the path, not a blur across the frame. */
import {type V,type P,add,sub,lerp2,range,clamp,lerp} from '../../../src/construction/space.ts'
import {starGlass} from './crystal.mts'
import {pup} from './calf.mts'
import {ease,pulse,at} from '../station/company.mts'
import {type Camera} from '../../../src/construction/travel/course.ts'
import {type Frame,comet} from './score.mts'
import {group,stroke,glint,round,oval,star,shove,stream,snow,ice,repeat,polar,rim,arc,rotate} from '../station/style.mts'
import {curve} from '../keeper/paper.mts'
import {escape} from './shots.mts'
type Project=(q:V)=>P
export function sparkTrail(t:number,pos:(t:number)=>P,r:number,alpha=1,history=28){
  const ribbon=(k:number,dy=0)=>curve(range(20,i=>{
    const u=i/19
    const [x,y]=pos(t-u*history*k)
    return [x,y+u*dy+r*.136*Math.sin(t*.341-u*18)*u] as P
  }))
  const [x,y]=pos(t),g=stream(362824)
  const sparks=repeat(75,i=>{
    const u=(g()+t*.025)%1,v=(g()-.5)*r*u*2.043
    const k=pos(t-history*u)
    return star(k[0]+v,k[1]+(g()-.5)*r*2.31*u,r*(.05+g()**2*.18),i%3?snow:glint,(1-u)**.73)
  })
  let trace=''
  for(const [i,s] of [3.1,2.32,1.49,.9,.426,.178,.091].entries()){
    trace+=stroke(ribbon(.516+i*.069),i<4?'#ff6731':glint,r*s,[.039,.071,.117,.163,.378,.78,.935][i])
  }
  return group('comet',trace+stroke(ribbon(1,r*.584),snow,r*.047,.693)+
    stroke(ribbon(.8,-r*.517),glint,r*.064,.416)+sparks+
    shove(x,y,starGlass(t)+star(0,0,79,snow),0,r/69),'',alpha)
}
export function ring(x:number,y:number,t:number,r:number,duration:number,tone=glint){
  const f=clamp(t/duration)
  if(f===0||f===1)return ''
  const k=1-(1-f)**2.41,s=r*k
  return shove(x,y,rim(s,tone,r*.011*(1-f))+
    rim(.91*s,snow,r*.004,.72)+
    repeat(14,i=>rotate(i*360/14+36*f,stroke(arc(s*.934,2,22),tone,r*.005)+
      star(0,-s,.0371*r*(1-f),tone,.774))),0,1,(1-f)**1.19)
}
export function incoming(f:Frame,c:Camera,project:Project,cm:P,u:number){
  const {t}=f
  if(t<255||t>=439)return ''
  const release=(x:number)=>lerp2(c.screen(comet(x)),cm,ease(x,364,385))
  const tail=t<399?sparkTrail(t,release,u*.239,1-ease(t,384,399),12.69):''
  const [x,y]=cm
  const hit=pulse(t,387,6,25)
  return tail+round(x,y,u*1.74,'@blaze',undefined,0,.863*hit)+round(x,y,u*.83,'@sunInGlass',undefined,0,.93*hit)
    +ring(x,y,t-386,u*1.576,31)+oval(x,y,u*2.47,u*.103,'@blaze',hit)
    +ring(...project(f.lamp.center),t-390,u*1.141,41,ice)
}
/** The lift sets the take-off point. The calf swims forwards, then
 * turns up. Grow out of the housing only after the fins clear it. */
export function departure(f:Frame,c:Camera,project:Project,u:number){
  const {t,lamp:l}=f
  if(t<escape-9||t>1143)return ''
  const a=t-escape
  const gate=ease(a,-7,15),v=at(a),go=ease(a,5,70)
  const k=v([-7,1],[3,1.03],[17,1.41],[42,2.537],[63,3.717],[73,4.81])
  const offset:V=[v([-7,0],[0,.059],[11,.548],[32,2.146],[59,4.14],[73,6.44]),
    v([-7,0],[4,.02],[15,.651],[37,1.969],[53,2.447],[73,3.491]),
    v([-7,0],[8,.84],[33,1.74],[73,2.846])]
  const p=add(l.center,offset)
  const atLamp=project(l.center)
  const shift=sub(p,l.center)
  const [cx,cy]=c.screen(l.center),[sx,sy]=c.screen(add(l.center,shift))
  const x=atLamp[0]+sx-cx+.034*u*(1-gate),y=atLamp[1]+sy-cy+(.016+.0224*Math.sin(t*.135))*u*(1-gate)
  const size=u*.00158*k
  const b=stream(90153)
  const particles=repeat(94,i=>{
    const k=b(),speed=.42+1.172*b(),d=Math.max(0,(a-19*k+5)/34)
    const q=polar(u*d*speed,i*137.5076)
    const j=u*lerp(.005,.041,b()**3)
    const opacity=.89*ease(d,0,.22)*(1-ease(d,.37,1.36))
    return i%3?star(atLamp[0]+q[0],atLamp[1]+q[1]-.641*d*u,j,i%2?snow:ice,opacity):
      round(atLamp[0]+q[0],atLamp[1]+q[1]-.853*d*u,j,'none',glint,j*.177,opacity)
  })
  const glow=pulse(t,escape+1,10,22)
  const light=round(...atLamp,u*1.733,'@cold',undefined,0,glow)+round(...atLamp,u*.911,'@blaze',undefined,0,glow)+
    oval(...atLamp,u*1.74,.059*u,'@cold',glow)
  // The glow reaches the glass two exposures before the fins cross it.
  // Until then the complete animal is still on the Crystal level.
  if(t<escape-7)return light
  const sweep=(s:number)=>curve(range(31,i=>{
    const d=i/30
    return [x-size*(140+d*479),y+size*(26+d*(64+153*go+s*72)+Math.sin(a*.169+d*6)*42)] as P
  }))
  const trails=repeat(4,i=>stroke(sweep(i-1.5),i%2?ice:glint,size*(i%2?2.84:1.8),.596*go))
  return light+ring(...atLamp,a+2,u*1.249,36,snow)+ring(...atLamp,a-3,u*1.762,42,ice)+particles+
    trails+round(x,y,413*size,'@cold',undefined,0,.822*gate)+
    shove(x,y,pup(t,{dive:v([-7,-9-4.21*Math.sin((1064*.109+3.42*ease(1064,1044,1099))*.541)],[4,-2],[19,-38],[38,-18],[56,-9],[73,-32])}),0,size,1)
}
