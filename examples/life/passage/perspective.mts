/** Set painting in the same curved coordinate system as the footprints.
 * Clip at the viewing plane before dividing. Do not pass giant paths
 * to the SVG compositor when a pier travels behind the camera. */
import {type V,type P,add,mix,lerp2,clamp} from '../../../src/construction/space.ts'
import {poly,stroke,xy,group} from '../wind/ink.mts'
import {road} from './route.mts'
import type {Frame} from './score.mts'
const near=.89
export const visible=([x,y]:P,margin=150)=>x> -margin&&x<1920+margin&&y> -margin&&y<1080+margin
function fence<T>(input:T[],height:(p:T)=>number,mix:(a:T,b:T,t:number)=>T){
  const out:T[]=[]
  for(let i=0;i<input.length;i++){
    const a=input[i]!,b=input[(i+1)%input.length]!
    const x=height(a),y=height(b)
    if(x>=0)out.push(a)
    if((x>=0)!==(y>=0))out.push(mix(a,b,x/(x-y)))
  }
  return out
}
export function painters(f:Frame){
  const {camera}=f,{screen,depth,focal,x,y}=camera
  const point=(s:number,u:number,h:number)=>road(s,u,h).p
  const pt=(s:number,u:number,h:number)=>screen(point(s,u,h))
  const scale=(p:V)=>focal/Math.max(near,depth(p))
  const k=(s:number,u:number,h:number)=>scale(point(s,u,h))
  const face=(qs:V[],color:string,outline?:string,w=0,alpha=1)=>{
    if(alpha<.001||qs.length<3)return ''
    const stage=qs.every(p=>depth(p)>=near)?qs:fence(qs,p=>depth(p)-near,mix)
    let ps=stage.map(screen)
    for(const edge of [([x]:P)=>x+43,([x]:P)=>1963-x,([,y]:P)=>y+45,([,y]:P)=>1125-y]){
      if(ps.every(p=>edge(p)<0))return ''
      if(ps.some(p=>edge(p)<0))ps=fence(ps,edge,lerp2)
    }
    if(ps.length<3)return ''
    return poly(ps,color,outline,w,clamp(alpha))
  }
  const line=(ps:V[],color:string,w:number,alpha=1)=>{
    if(alpha<.001||w<.018)return ''
    let out='',was=true
    for(let j=1;j<ps.length;j++){
      let u=ps[j-1]!,v=ps[j]!
      const a=depth(u),b=depth(v)
      if(a<near&&b<near){was=true;continue}
      if(a<near||b<near){
        const z=mix(u,v,(a-near)/(a-b))
        if(a<near){u=z;was=true}
        else v=z
      }
      let i=screen(u),k=screen(v)
      if(Math.min(i[0],k[0])>2020||Math.min(i[1],k[1])>1180||Math.max(i[0],k[0])< -100||Math.max(i[1],k[1])< -100){was=true;continue}
      const d=Math.max(Math.abs(i[0]-k[0]),Math.abs(i[1]-k[1]))
      if(d>12426){
        const slope=lerp2(i,k,.5)
        i=lerp2(slope,i,11423/d);k=lerp2(slope,k,11423/d);was=true
      }
      out+=(was?'M'+xy(i):'')+'L'+xy(k)
      was=false
    }
    return stroke(out,color,Math.min(82,w),clamp(alpha))
  }
  const patch=(s1:number,s2:number,x1:number,x2:number,y:number,color:string,opacity=1,edge?:string,border=0)=>
    face([point(s1,x1,y),point(s2,x1,y),point(s2,x2,y),point(s1,x2,y)],color,edge,border,opacity)
  const wall=(s1:number,s2:number,x:number,h:number,g:number,color:string,alpha=1)=>
    face([point(s1,x,h),point(s2,x,h),point(s2,x,g),point(s1,x,g)],color,undefined,0,alpha)
  const end=(s:number,x1:number,x2:number,h:number,g:number,color:string,alpha=1)=>
    face([point(s,x1,h),point(s,x2,h),point(s,x2,g),point(s,x1,g)],color,undefined,0,alpha)
  const hung=(name:string,p:V,draw:()=>string,size=1,max=2.5,alpha=1)=>{
    const d=depth(p)
    if(d<1.5||alpha<=.002)return ''
    const q=screen(p),radius=scale(p)*size
    if(!visible(q,radius*max))return ''
    return group(name,draw(),'translate('+xy(q)+') rotate('+camera.roll+') scale('+(radius*.01).toFixed(6)+')',clamp(alpha))
  }
  const film=(q:V,x0:number,y0:number)=>add(add(q,x,x0),y,y0)
  return {f,point,scale,pt,k,face,line,patch,wall,end,hung,film,screen,depth}
}
export type Set=ReturnType<typeof painters>
