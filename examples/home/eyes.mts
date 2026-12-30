import type {oru} from './cast.mts'
type PortraitRig=ReturnType<typeof oru>
import {dot,add,mul as times,sub} from '../../src/construction/space.ts'
import type {Expression} from './cast.mts'
import {type Pt, ink,gloss,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx} from './pen.mts'

/** The visible arc stops at a tangent. Continue to the outer canthus
 * in skin, so a far eyelid can never turn back through the sclera. */
export function lensEdge(rig:PortraitRig,j:number){
 const {orbit:q}=rig.eyes[j],camera=times(rig.front,6.8)
 const facing=(t:number,top:boolean)=>{
    const p=q.rim(t,top)
    return dot(sub(p,q.c),sub(camera,p))/q.r
 }
 const tangent=(top:boolean)=>{
    let a=.41,b=1
    if(facing(b,top)>0)return b
    for(let k=0;k<16;k++){const t=(a+b)*.5;if(facing(t,top)>0)a=t;else b=t}
    return a
 }
 return Math.min(tangent(true),tangent(false))
}
export function aperture(rig:PortraitRig,j:number,e:Expression){
 const {orbit:q}=rig.eyes[j],p=rig.project
 const far=j===1,sg=far?1:-1
 const limit=lensEdge(rig,j)
 const breadth=(far?1.10:1)+(e.shape-1)*(far?.48:.55)
 const lift=Math.max(0,e.smile)*e.shut
 const center=p(q.rim(.5*limit,true))
 const end=mix(p(q.rim(limit,true)),p(q.rim(limit,false)))
 const edge=(t:number,top:boolean)=>{
   const [x,y]=p(q.rim(t*limit,top)),a=smooth((t-.29)/.71)
   // Turn the returning lid into the skin at its tangent. Both margins meet.
   const y1=y+(end[1]-p(q.rim(limit,top))[1])*a**1.32+((far?1.8:1)*Math.sin(Math.PI*t*1.2))*(top?1:-.78)*(1-e.shut)
   const shut=Math.sin(Math.PI*t)*(21*lift-2*e.shut*(1-lift))
   return [center[0]+(x-center[0])*breadth,y1-shut] as Pt
 }
 return {edge,limit,far,sg}
}
export function eyeArt(rig:PortraitRig,j:number,e:Expression,id:string){
 const {orbit:q,brow:b,globe:g}=rig.eyes[j],p=rig.project
 const {edge,far,sg}=aperture(rig,j,e)
 const pupil=g(rig.goal),aim=p(pupil.point),k=far?.8:1
 const bridge=rig.bridge
 const u0=far?bridge.margin(t=>edge(t,true)):0
 const v0=far?bridge.margin(t=>edge(t,false)):0
 const trim=0
 const row=(t:number,top:boolean)=>edge(t+(1-t)*(top?u0:v0),top)
 const top=span(8,t=>row(t,true)),bot=span(8,t=>row(t,false))
 const join=span(4,t=>{const y=bot[0][1]*(1-t)+top[0][1]*t;return [bridge.edge(y),y] as Pt})
 const path=spline(top)+spline([...bot].reverse(),1,'L')+(far&&(u0||v0)?spline(join,1,'L'):'')+'Z'
 const a=top[0],z=top.at(-1)!,width=Math.abs(z[0]-a[0])
 const lash=offset(z,sg*(far?9:18),-11+4*e.shut)
 const lid=weight([...top,lash],t=>(1.05+(e.shut*1.6+9.2)*Math.sin(Math.PI*t**(far?1.05:1.61))**.71+(far?2.4*(1-t):0))*k,ink,-sg*.2)
 const fold=span(6,t=>offset(row(t*.85+.07,true),sg*(t*3-1),-7-3*Math.sin(Math.PI*t)))
 const brow=span(8,t=>{
   const [x,y]=p(b(t*(far?.82:.97),0))
   if(!far)return [x-4,y] as Pt
   return [bridge.cut[3][0]+4+(30+16*clip((43-e.yaw)/9))*t, y+3+smooth((t-.61)/.39)*5] as Pt
 })
 // Preserve an air gap between a lifted eyelid and the underside of the brow.
 for(let i=0;i<brow.length;i++){
   const q=brow[i],nearest=top.reduce((r,s)=>Math.abs(s[0]-q[0])<Math.abs(r[0]-q[0])?s:r)
   q[1]=Math.min(q[1]-6,nearest[1]-16-.026*width)
 }
 const root=brow[0]
 let art=''
 const mid=bot[4]
 if(!far){
    art+=fx(fill('M'+at(offset(root,-9,1))+spline([...brow.slice(1)].map(q=>offset(q,-2,0)),1,'L')+'Q'+at(offset(z,-29,-25))+' '+at(offset(z,-1,2))+'Q'+at(offset(mid,40,-29))+' '+at(offset(a,8,-7))+'Q'+at(offset(root,-13,23))+' '+at(offset(root,-9,1))+'Z','#7e2444',0,ink,alpha(.29)))
    art+=fx(weight(fold,2.2,'#813232'))
 }
 art+=weight(brow,t=>k*(1+14*(.9+.1*e.shape)*(.58+.42*Math.sin(Math.PI*Math.sqrt(t)))*(.06+.94*smooth((1-t)/.52)))*(.37+.63*smooth(t/.14)))
 if(q.open>.02){
    const t0=(r:number)=>span(12,t=>p(pupil.circle(r,t)))
    const disc=(r:number,c:string,w=0)=>fill(spline(t0(r))+'Z',c,w)
    const radius=q.size*clip(.99+.27*(e.shape-1),.8,1.17)
    let ins=disc(radius,'url(#honey)',2.7)+disc(q.pupil,'#21142c',1.1)
    const glint=offset(aim,far?-4:-7,-6+8*e.shut)
    ins+=fx(spot(glint,6*k,'#fffdf3',0,'',5.6*k)+spot(offset(aim,3,-5),2.3,gloss)+weight(span(5,t=>p(pupil.circle(radius*.79,.12+.26*t))),3.2,'#ffdb7a'))
    const shade=top.map((r,i)=>offset(r,0,6+3*Math.sin(Math.PI*i/8)))
    ins+=fx(group('',ribbon(top,shade,'#541530'),'',alpha(.31)))
    art+=fill(path,'url(#eye-white)',far&&u0?0:1.75,'#6e2c37')+mask(id+'-socket'+j,path,ins)
    art+=weight(bot.slice(far?0:3),1.9,'#4e2033')
 }
 art+=lid
 art+=weight([row(.63,true),offset(row(.85,true),sg*2,-2),offset(z,sg*2,-18+4*e.shut)],3.6*k)
 if(!far)art+=weight([row(.63,true),offset(row(.77,true),-1,-2),offset(row(.83,true),-7,-14)],2.9)
 if(!far){
   const t=span(6,t=>offset(row(.35+.54*t,false),-3,7+4*e.squint))
   art+=fx(weight(t,2.6,'#ffbf66'))
   if(e.smile>.42||e.shut>.4)art+=group('',weight([offset(z,10,9),offset(z,16,8),offset(z,26,10)],1.75,'#78313a'),'',alpha(clip(e.smile*.78+.32*e.shut)))
 }
 return {art:group('',art,'',trim?alpha(1-trim):''),root,aim,top,bot,brow,width,upperAt:(t:number)=>row(t,true),corner:z,mid,u0,v0}
}
