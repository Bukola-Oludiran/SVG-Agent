import type {oru} from './cast.mts'
type PortraitRig=ReturnType<typeof oru>
import type {Expression} from './cast.mts'
import {type Pt, ink,gloss,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx} from './pen.mts'

export function lips(r:PortraitRig,e:Expression,id:string,finish=true){
 const {oral:o,project:p}=r
 // As the far corner wraps behind the dental cylinder, keep its last
 // visible meridian. The two margins meet there.
 const mer=span(32,t=>p(o.inside(t,0))[0])
 const tmax=Math.max(.61,mer.indexOf(Math.max(...mer))/32),tend=Math.min(1,tmax+.018)
 const projectedLip=(t:number,high:boolean,h:number)=>{
   const a=p(o.lip(t*tend,high,h))
   const v=smooth((t-.63)/.37)
   const [x,y]=p(o.inside(t*tend,0))
   const k=1-v*smooth((1-tend)*6)
   const bow=Math.sin(Math.PI*t)
   return [x+(a[0]-x)*k,y+(a[1]-y)*k*.78-e.smile*(14*(1-t)**2+4*t**3-4*bow)] as Pt
 }
 // In the final cleanup, walk the turning point of the dental cylinder.
 // Several lip cross-sections project to the same x on the far side.
 // Draw only the forward-facing return. Its four edges share one corner.
 const pin=mix(projectedLip(1,true,0),projectedLip(1,false,0))
 pin[0]=Math.max(...mer)+1.4
 pin[1]+=Math.max(e.smile,0)*4.8
 const atLip=(t:number,top:boolean,h:number):Pt=>{
    if(!finish)return projectedLip(t,top,h)
    const a=projectedLip(t,top,h)
    const start=.38
    if(t<=.3)return a
    const g=projectedLip(start,top,h),u=(t-start)/(1-start)
    const end=pin[0]+(g[0]-pin[0])*(1-u)*(1-.46*u)
    const seam=projectedLip(t,top,0)
    const y2=pin[1]+(seam[1]-pin[1])*(1-smooth((t-.77)/.23))
    const plain=projectedLip(start,top,0)
    const smile=plain[1]+(pin[1]-plain[1])*(u**1.45)+Math.sin(u*Math.PI)*(top?2.4:1.8)
    const v=smooth((e.smile-.06)/.48)
    const wet=y2+(smile-y2)*v
    const rim=wet+h*(top?-1:1)*(top?20:18)*Math.sin(Math.PI*t)**.91
    const weight=smooth((t-start)/(.46-.246*v))
    const old=t<=start?a:[end,a[1]*(1-weight)+rim*weight] as Pt
    const origin=projectedLip(.3,top,0),prev=projectedLip(.2,top,0)
    const dx=pin[0]-origin[0]
    const mid=projectedLip(.477,top,0)[1]
    const z=(t-.3)/.7,w=1-z
    const c1=origin[1]+(origin[1]-prev[1])*.39*dx/(origin[0]-prev[0])
    const c2=(8*mid-origin[1]-pin[1])/3-c1
    const surface=(a:number,b:number,c:number,d:number)=>w**3*a+3*z*w*w*b+3*w*z*z*c+z**3*d
    const sx=surface(origin[0],origin[0]+.39*dx,pin[0]-.21*dx,pin[0])
    const sy=surface(origin[1],c1,c2,pin[1])
    const seat=projectedLip(.3,top,h)
    const plump=(top?1.24:1.05)*Math.sin(Math.PI*z)**.9
    const height=(seat[1]-origin[1])*(w+.54*plump)
    const ink:Pt=[sx+(seat[0]-origin[0])*w,sy+height]
    return mix(old,ink,smooth((e.smile-.14)/.36))
 }
 const side=(h:number,top=true)=>span(10,t=>atLip(t,top,h))
 const upper=side(0),lower=side(0,false)
 const u=side(.95),l=side(.91,false)
 const high=side(.45),low=side(.51,false)
 const start=upper[0],center=upper[5],end=upper.at(-1)!
 let body=fx(group('',ribbon(l,span(10,t=>offset(l[Math.round(t*10)],finish?-7*Math.sin(t*Math.PI): -9,5*Math.sin(t*Math.PI))),'#78263b'),'',alpha(.38)))
 body+=ribbon(upper,u,'#8b2436')+ribbon(lower,l,'url(#lips)')
 body+=fx(weight(low.slice(5,9),2.65,'#ff9758'))
 body+=weight([...l.slice(2,7)],1.3,'#87233a')
 const seam=spline(upper)+spline([...lower].reverse(),1,'L')+'Z'
 if(e.mouth>.012){
    body+=fill(seam,'#39142e')
    let ins=spot(offset(lower[5],0,7),28,'#e75858',0,'',17)
    if(o.show){
       const teeth=span(10,t=>p(o.dental(t*tend,1)))
       if(finish){
         const incisor=teeth[4]
         for(let j=5;j<teeth.length;j++){
            const q=(j-4)/6
            const end=offset(pin,-.3,3.2)
            const p=mix(incisor,end,q)
            teeth[j]=offset(p,0,4*Math.sin(q*Math.PI))
         }
       }
       const gum=teeth.map((q,i)=>offset(q,0,-24))
       ins+=ribbon(gum,teeth,'#fff0c7',1.3,'#814039')
    }
    body+=mask(id+'-dental',seam,ins)
 }
 body+=weight(upper,t=>1.3+2.35*Math.sin(t*Math.PI)**.5,'#411328')
 body+=weight([offset(start,-7, e.smile>0?-6:3),start,mix(start,upper[2],.64)],3.45,'#6e2332')
 if(e.smile>.3)body+=group('',weight([offset(start,-4,-12),offset(start,-9,-8),offset(start,-12,-1)],1.45,'#975137'),'',alpha(e.smile))
 return {body,upper,lower,start,end,center,u,l}
}

export function snub(r:PortraitRig,lid:number){
 const {project:p,form:f,nose:o,tip}=r
 const a=p(tip),v=p(o.alar(-1).c),z=p(o.bridge(-.214,0))
 const base=offset(v,-3,2)
 // Stop the ink at the highest point of the far upper lid. Keep
 // the three-dimensional bridge continuous behind the lost edge.
 const ridge=r.bridge.cut
 const slope=[...ridge.slice(7,-1),a]
 const bridge=span(9,t=>{
   const y=lid+(ridge[9][1]-lid)*t
   return [r.bridge.edge(y),y] as Pt
 })
 const flat='M'+at(offset(base,-3,3))+'C'+at(offset(v,-16,-25))+' '+at(offset(ridge[9],-19,18))+' '+at(offset(ridge[7],-15,-4))+'Q'+at(offset(bridge[2],-9,6))+' '+at(bridge[0])
 let art=fx(fill(flat+spline([...bridge.slice(1),...ridge.slice(10,-1),a,offset(a,-1,4),offset(z,2,-6),offset(z,-8,-6)],1,'L')+'Z','url(#sunward)',0,ink,alpha(.43)))
 const saddle=bridge
 const baseplane=saddle.map((q,i)=>offset(q,-9*Math.sin(Math.PI*i/(saddle.length-1))**1.2,i*.22))
 art+=fx(group('',ribbon(saddle,baseplane,'#c3583b'),'',alpha(.29)))
 art+=weight(bridge,t=>.08+2.53*Math.sin(t*Math.PI)**.73,'#713038')
 art+=fx(weight([...bridge.slice(3,9),...ridge.slice(9,-1)].map(q=>offset(q,-2,0)),2.2,'#ffcf75'))
 const floor=offset(z,4,-6)
 const underside=spline([offset(v,-7,6),offset(v,12,5),floor,offset(a,-1,3)])
 art+=fx(fill(underside+'Q'+at(offset(a,-13,9))+' '+at(offset(v,7,-4))+'Z','#b04335'))
 art+=weight([...slope.slice(3),offset(a,-1,3),floor,offset(z,-7,-6)],t=>.52+1.94*Math.sin(Math.PI*t)**.6,'#743138')
 art+=weight([offset(v,-14,3),offset(v,-11,-4),offset(v,-2,0)],3.2,'#9e4234')
 art+=fill('M'+at(offset(base,-7,3))+'q7 -7 17 0q-6 3 -17 0Z','#682238')
 art+=fx(weight([...slope.slice(2,5),offset(a,-2,-2)],3.15,'#ffed97'))
 art+=fx(spot(offset(a,-9,-3),2.8,gloss,0,'',1.8))
 return {art,point:a,base,slope,bridge}
}
