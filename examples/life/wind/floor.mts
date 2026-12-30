/** Floor inlays, an upholstered stool and contact shadows all use the
 * actual set plane. Cues from boot rocker and cushion compression are
 * independent from the camera pan. */
import {type Camera,type V,X,Y,Z,tau,add,mul,plane,world,group,xy,
  rect,round,oval,path,stroke,rim,repeat,shove,rotate,linear,radial,sun,ink,bronze} from './ink.mts'
import {gold,edge,leaf,drum,leafMark,pin} from './metal.mts'
import {type Acting,stool} from './score.mts'
import {footprint} from './case.mts'
import {sole} from '../../../src/construction/winding/step.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
export const hallDefs=()=>linear('parquet',[[0,'#522344'],[.067,'#8f4b59'],[.216,'#733646'],[.613,'#3d213e'],[1,'#141632']])
  +linear('tile',[[0,'#fa9a67',.64],[.44,'#a24655',.251],[1,'#1b0f29',.453]])
  +linear('velour',[[0,'#aa383f'],[.34,'#dc5446'],[.46,'#bc4344'],[.81,'#802041'],[1,'#521737']],.41,.87)
  +radial('shadow',[[0,'#130e21',.991],[.528,'#130e24',.86],[.795,'#180b25',.44],[1,'#231121',0]])
  +radial('down',[[0,'#25102a',.96],[.61,'#25102e',.898],[.863,'#251330',.665],[1,'#25102d',0]])
  +radial('trail',[[0,'#ffdf7b',.77],[.311,'#f7a24c',.466],[.74,'#ed8c5a',.14],[1,'#753d57',0]])
export function floor(v:Camera,t:number){
  const rings=shove(225,0,rim(419,ink,18.113)+rim(419,edge,12.593)+rim(424.59,sun,2.162)
    +rim(355.234,'#ca6a46',3.041)+rim(348.346,ink,3.421)
    +repeat(100,i=>rotate(i*3.6,leafMark(0,-384,0,i%5===0?27.16:15.019,i%5===0?leaf:edge,1.226))))
  const wood=rect(-1750,-1150,3500,2370,'@parquet')
    +repeat(12,j=>repeat(21,i=>{
      const x=-1962+i*196+(j%2)*98,y=-1150+j*192
      return rect(x,y,195,191,'@tile','#321937',1.79,0,.25+.193*Math.sin(j+i*6.172))
    }))
    +repeat(12,j=>stroke('M-1820 '+(-1148+j*192)+'h3530','#d96c47',2.4,.393))
  const mirror=oval(101,-581,384,1261,'@trail',.683)+oval(86,-754,101,1121,'@trail',.517)
    +repeat(21,i=>oval(64+23*Math.sin(i*2.24+t*.024),-668+i*57,19+51*(1+Math.sin(i*2.147+.52)),2.7,'#ffdb82',.292))
  const c=[0,0,0] as V
  return plane(v,c,X,mul(Z,-1),wood+mirror+rings,'floor')
}
const stoolLeg=(angle:number,h:number,r:number)=>add(add(stool,[Math.sin(angle),0,Math.cos(angle)],r),Y,h)
const legs=[.48,.48+tau/4,.48+tau/2,.48+3*tau/4]
export function chair(v:Camera,t:number){
  const rise=ease(t,55,64)
  const top=add(stool,Y,1.645+.098*rise)
  const leg=(a:number)=>{
    const pa=v.pt(stoolLeg(a,0,.955)),pb=v.pt(stoolLeg(a,1.41,.662))
    const x=pb[0],y=pb[1]
    const rotation=Math.atan2(pb[0]-pa[0],pa[1]-pb[1])*360/tau
    const height=Math.hypot(x-pa[0],y-pa[1])
    const shaft=path('M-12.6 0H12.6L11.5 20Q10 71 6.58 101L6.85 134H-6.85L-6.58 101Q-10 71 -11.5 20Z','@column',ink,1.574)
      +stroke('M-6.51 24Q-5.21 59 -3.61 89','#ad574e',1.452)
      +rect(-12.32,13,24.64,9.9,gold,ink,1.28,2)
      +rect(-9.14,94,18.28,7.12,edge,ink,1.37,2)+rect(-8.44,123,16.88,7.25,gold,ink,1.31,2)
      +rect(-9.54,130,19.08,5.829,'@case',ink,.954,2.1)
    return {z:v.depth(stoolLeg(a,.6,.862)),ink:shove(x,y,shaft,rotation,1,1,height/136)}
  }
  const sorted=legs.map(leg).sort((a,b)=>a.z-b.z)
  const ground=(a:number)=>stoolLeg(a,.444,.851)
  const stretcher=repeat(4,i=>stroke('M'+xy(v.pt(ground(legs[i]!)))+'L'+xy(v.pt(ground(legs[(i+1)%4]!))),ink,9.74)
     +stroke('M'+xy(v.pt(ground(legs[i]!)))+'L'+xy(v.pt(ground(legs[(i+1)%4]!))),bronze,6.947))
  const support=sorted.map((l,i)=>(i===2?stretcher:'')+l.ink).join('')
  const edgeY=add(stool,Y,1.45)
  const bottom=drum(v,edgeY,X,mul(Z,-1),Y,108.4,16,round(0,0,108.4,'@case',ink,1.271),'@walnut',1.63)
    +drum(v,add(stool,Y,1.487),X,mul(Z,-1),Y,111,5,round(0,0,111,edge,ink,1.466),gold,1.22)
  const seat=drum(v,top,X,mul(Z,-1),Y,108.216,15.97+9.8*rise,round(0,0,108.216,'@velour',ink,1.258)
      +rim(102.36,'#ffc268',1.44)+oval(-24,-2,66,56,'@bloom',.172),
    '@velour',1.239,19)
  const pins=repeat(11,i=>{
    const [u,h]=v.pt(stoolLeg((i/10-.5)*2.93,1.372,1.088))
    return pin(u,h,3.53,false,i*21)
  })
  return group('stool',support+bottom+seat+pins)
}
export function shadows(v:Camera,q:Acting){
  const shadow=(where:V,u:number,h:number,alpha:number,c='@shadow')=>
    plane(v,[where[0],0,where[2]],X,mul(Z,-1),oval(0,0,u,h,c,alpha))
  let art=shadow(add(stool,Z,.224),181,162,.48)
  for(const a of legs)art+=shadow(stoolLeg(a,0,.955),20,21,.915)
  const offset:V=[-1.086,0,2.344]
  const cast=[...footprint,add(footprint[2]!,offset),add(footprint[1]!,offset),add(footprint[0]!,offset)]
  art+=world(v,cast,'#20122a',undefined,0,.48)+shadow([4.071,0,-.613],285,171,.766)
  const base=q.v.get('base')
  art+=shadow(add(base,offset,.344),167,188,.49,'@down')+shadow(add(base,offset,1.13),184,296,.32,'@shadow')
  for(const side of ['left','right'] as const){
    const f=q.stance.feet[side]
    const x=f.frame.x,z=[Math.sin(f.yaw*tau/360),0,Math.cos(f.yaw*tau/360)] as V
    const lift=Math.max(0,Math.min(f.toe[1],f.heel[1]))
    const floor=add([f.ankle[0],0,f.ankle[2]],z,.213)
    art+=plane(v,floor,x,mul(z,-1),oval(0,0,38+lift*48,74+lift*66,'@down',.68*Math.exp(-lift*6))
      +oval(0,(sole.heel+.10)*100-21,28,27,'@shadow',.922*Math.exp(-f.heel[1]*16))
      +oval(0,25,30.43,34.073,'@shadow',.951*Math.exp(-f.toe[1]*18)))
  }
  return group('floor-shadows',art)
}
