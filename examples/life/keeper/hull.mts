import {band,add,sample,path,remap,round,ease,beat,night,gold,azure,milk} from './paper.mts'
import {type Swim,backbone,profile,flipper,eye,bell,vent} from '../../../src/construction/keeper/leviathan.ts'
import {norm,cross} from '../../../src/construction/space.ts'

export function motion(t:number,flex=1,angle=0):Swim {
  const w=ease(t,777,891),k=beat(t)
  return {time:t,wake:w,flex,pitch:k([139,3.2],[283,.9],[467,2.25],[667,1.14],[782,2.6],[838,1],[902,-8.7],[968,-1.49],[1018,-12.2],[1080,-6.44])+.37*Math.sin(t*.051),
    yaw:k([131,-4.91],[226,11.3],[300,6.68],[328,4.57],[390,2.08],[496,5.1],[673,-4.86],[750,3.07],[794,1.1],[820,12.45],[883,9.21],[945,-6.44],[1003,-11.78],[1080,-20])+angle,
    roll:k([154,-3],[289,3.55],[350,1.1],[473,-3.4],[709,.77],[747,2],[777,1],[836,-4],[890,6.7],[932,2.1],[1007,-3.4],[1080,6.86])}
}
export type Look={x:number,y:number,size:number}
export function animal(t:number,flex=1,angle=0,look?:Look,trim?:Partial<Pick<Swim,'pitch'|'roll'>>){
  const swim={...motion(t,flex,angle),...trim},v=profile(swim),spine=backbone(swim)
  const near=flipper(swim,1),far=flipper(swim,-1)
  const awake=ease(t,774,795),day=ease(t,800,963)
  return {t,swim,v,spine,near,far,awake,day,...(look?{look}:{})}
}
export type Whale=ReturnType<typeof animal>
export const back='M-332 -82 C-269 -100 -230 -138 -173 -155 C-72 -185 33 -196 167 -171 C234 -158 281 -144 337 -142 Q362 -145 377 -135 C434 -134 511 -129 575 -105 C612 -91 640 -78 654 -58 Q659 -56 664 -49 Q680 -40 676 -26 Q689 -11 679 8 Q678 26 661 42 Q652 63 619 84 Q595 119 556 135 C465 201 334 220 218 212 C85 204 -53 182 -165 153 C-224 137 -292 112 -342 87'
export const mouth='M682 -16 C640 26 578 52 511 59 C460 64 419 49 391 55 C349 65 324 83 285 91'
export const throat=mouth+'C156 123 -62 69 -182 64 C-240 59 -287 66 -333 76 L-333 144 L-46 235 L313 279 L631 223 L704 62Z'

export function tailEdges(w:Whale){
  const {v,spine}=w
  const p=(t:number,r:number,z=0)=>{
    const {p,f,radius,width}=spine.at(t)
    const u=norm(cross(v.eye,f)),b=cross(f,u)
    return v.pt(add(add(p,u,radius*r),b,z*width))
  }
  const side=(r:number)=>sample(30,t=>p(t,r))
  const lower=side(1),upper=side(-1)
  return {p,side,upper,lower}
}
export function hull(w:Whale){
  const {v}=w
  const project=(x:number,y:number)=>v.pt([x,y,0])
  const head=remap(back,project)
  const d=head+' L'+project(-338,-78).join(' ')+'Z'
  const {upper,lower}=tailEdges(w)
  return {d,head,project,upper,lower}
}
export function tailShot(w:Whale,side:number){
  const {v,spine}=w
  const point=(s:number,k:number,z=0)=>v.pt(spine.fluke(side,s*1.21,k*1.21,z))
  const tip='M-3 -23 C43 -27 129 -44 200 69 Q213 94 221 136 Q184 103 153 99 C86 107 59 40 23 41 Q6 38 0 29 L-7 24Z'
  const d=remap(tip,point)
  return {point,d}
}
export function finPlan(w:Whale,s:1|-1){
  const {v}=w,r=s===1?w.near:w.far
  const point=(x:number,y:number,z=0)=>v.pt(r.point(x,y,z))
  const edges=(side:number)=>sample(45,u=>{
    const x=375*u
    const f=u**.74
    const radius=(35+u*151)*(1-u)**.913
    const notch=side<0?Math.sin(u*Math.PI*15.8)*4.651*(1-u):Math.sin(u*31)*2.94
    return point(x,side*radius+notch-22*f)
  })
  const upper=edges(-1),lower=edges(1)
  return {point,upper,lower,d:band(upper,lower)}
}
export function draft(w:Whale){
  const {v}=w,{d,upper,lower}=hull(w)
  return path(finPlan(w,-1).d,'#342554')
    +path(d,'@enamel')
    +path(remap(mouth,(x,y)=>v.pt([x,y,69])),'none',milk,2)
    +path(tailShot(w,-1).d,'@spar',night,2)
    +path(tailShot(w,1).d,'@spar',night,2)
    +path(band(upper,lower),'@enamel')+path(finPlan(w,1).d,'@spar',night,2)
    +round(...v.pt(bell),110,'@india',gold,9)
    +round(...v.pt(eye),29,'@suncoil')
    +round(...v.pt(vent),4,azure)
}
