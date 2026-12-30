/** Local set construction. Positive height is up. Curves on a curved
 * surface are sampled before projection. Flat enamel insets use the local
 * frame at their own attachment point. */
import type {Camera} from '../../../src/construction/travel/course.ts'
import {type V,type P,X,Y,Z,add,sub,mul,turn,tau,range,sample} from '../../../src/construction/space.ts'
import {poly,group,xy,stroke,loop,mask,n} from './style.mts'
export type Point=(x:number,y:number,z?:number)=>V
export const axes=(base:V,yaw=0,bank=0,nod=0):Point=>{
  const east=turn(X,Y,yaw),out=turn(Z,Y,yaw)
  const x=turn(east,out,nod),y=turn(turn(Y,out,nod),x,bank),z=turn(out,x,bank)
  return (a,b,c=0)=>add(add(add(base,x,a),y,b),z,c)
}
export function jig(c:Camera,base:Point){
  const p=(a:number,b:number,z=0)=>c.screen(base(a,b,z))
  const scale=(x:number,y:number,z=0)=>c.focal/c.depth(base(x,y,z))
  function face(x:number,y:number,z:number,art:string,k=1,name='',alpha=1){
    const o=p(x,y,z),d=p(x+k*.01,y,z),e=p(x,y-k*.01,z)
    return group(name,art,'matrix('+[d[0]-o[0],d[1]-o[1],e[0]-o[0],e[1]-o[1],...o].map(v=>v.toFixed(7)).join(' ')+')',alpha)
  }
  const visible=(x:number,y:number,z:number,r:number)=>{
    if(c.depth(base(x,y,z))<1)return false
    const a=p(x,y,z),b=r*scale(x,y,z)
    return a[0]>-b&&a[0]<1920+b&&a[1]>-b&&a[1]<1080+b
  }
  const point=(q:V)=>p(...q)
  const part=(vs:V[],color:string,edge?:string,width=0,alpha=1)=>poly(vs.map(point),color,edge,width*scale(...vs[0]!),alpha)
  const slab=(a:number,b:number,d:number,e:number,z:number,color:string,edge?:string,width=0,alpha=1)=>
    part([[a,b,z],[d,b,z],[d,e,z],[a,e,z]],color,edge,width,alpha)
  const cord=(ps:V[],color:string,w:number,alpha=1)=>stroke('M'+ps.map(v=>xy(point(v))).join('L'),color,w*scale(...ps[0]!),alpha)
  function disc(x:number,y:number,z:number,r:number,color:string,edge?:string,width=0,alpha=1,h=r){
    return part(range(48,i=>[x+Math.sin(i*tau/48)*r,y+Math.cos(i*tau/48)*h,z]),color,edge,width,alpha)
  }
  const area=(name:string,limits:V[],art:string)=>mask(name,loop(limits.map(point)),art)
  const line=(x:number,y:number,z:number,u:number,v:number,w:number,color:string,width:number,alpha=1)=>
    cord([[x,y,z],[u,v,w]],color,width,alpha)
  return {p,point,base,cam:c,scale,visible,face,slab,part,cord,disc,area,line}
}
export type Jig=ReturnType<typeof jig>
export function hullPoint(base:Point,x:number,y:number,z:number,right:V,up:V):Point{
  const anchor=base(x,y,z),axis=sub(base(x,y,z+1),anchor)
  return (a,b,c=0)=>add(add(add(anchor,right,a),up,b),axis,c)
}
export const pathAlong=(points:P[])=>'M'+points.map(xy).join('L')
export const pathWith=(c:Camera,points:V[])=>pathAlong(points.map(c.screen))
export const curve=(p:Point,x:number,y:number,z:number,r:number,start:number,end:number,steps=30)=>
  sample(steps,k=>p(x+r*Math.cos(start+(end-start)*k),y+r*Math.sin(start+(end-start)*k),z))
export const midpoint=(a:V,b:V)=>mul(add(a,b),.5)
export const opacity=(art:string,a:number)=>group('',art,'',Number(n(a)))
