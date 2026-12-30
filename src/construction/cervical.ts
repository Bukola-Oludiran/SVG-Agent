/** Join the head and trunk in three dimensions. Values are in closed
 * head heights. +Z points out of the face. Section zero lies just under
 * the clavicles. Only the last section is rigid in the cranial frame.
 * This is an artist's construction, not a joint limit model. */
import {neckTurn} from './life/neck-turn'
import {firstShoulder,shoulderRun} from './shoulder-rule'
import {fittedShoulder} from './shoulder-performance'
import {innerClavicle,type Girdle} from './girdle'
import {z} from 'zod'
import {type V,type Frame,O,X,Y,Z,add,sub,mix,mul,rotate,frame,lerp,clamp,sample,range,dist,rad,tau} from './space'
import {profile} from './sections'
import type {designSurface} from './profile-form'

type Form=ReturnType<typeof designSurface>
export const neckStyle=z.object({
  motion:z.enum(['fitted','classic']).optional(),
  slope:z.enum(['simple','fitted']).default('fitted'),
  length:z.number().finite().min(.77).max(1.25).default(1),
  width:z.number().finite().min(.73).max(1.29).default(1),
  advance:z.number().finite().min(.03).max(.36).default(.243),
  throat:z.number().finite().min(0).max(1.8).default(.86),
  muscle:z.number().finite().min(0).max(1.65).default(1),
}).strict()
export type NeckStyle=z.output<typeof neckStyle>
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
const bell=(n:number,r:number)=>Math.exp(-((n/r)**2))
export const localMount=(f?:Form):V=>f?
    [0,f.occiput.low+.082,f.occiput.center[2]+.047]:[0,-.181,-.145]
const shoulderHeight=(cfg:NeckStyle,bust=false)=>(bust?.818:.889)+.49*(cfg.length-1)
const chinAxis=(cfg:NeckStyle,bust=false):V=>[0,shoulderHeight(cfg,bust),cfg.advance]
/** Compose the head turn in the axes of the chest. Adding three Euler
 * coordinates changes the length of the projected neck in a deep bend. */
export function relativeAngles(parent:Frame,local:V):V{
  const [x,y,z]=[X,Y,Z].map(axis=>parent.vector(rotate(axis,local))) as [V,V,V]
  const pitch=Math.atan2(-z[1],Math.hypot(z[0],z[2]))
  if(Math.hypot(z[0],z[2])<1e-9)return [Math.atan2(-x[2],x[0])/rad,pitch/rad,0]
  return [Math.atan2(z[0],z[2])/rad,pitch/rad,Math.atan2(x[1],y[1])/rad]
}
export function carryHead(frame:Frame,cfg:NeckStyle,turn:V,f?:Form,bust=false){
   const seat=localMount(f)
   const center=chinAxis(cfg,bust)
   const base=add(center,seat)
   // Preserve the original construction for existing figure plans. In
   // fitted mode, advance the seat with the measured three-link turn.
   const chain=cfg.motion==='fitted'?neckTurn(turn,cfg.length):undefined
   const pitch=Math.sin(turn[1]*rad),roll=Math.sin(turn[2]*rad)
   const travel:V=chain?.travel??[-.154*roll,-.064*(pitch**2+roll**2),.152*pitch]
   const pivot=add(base,travel)
   const angles=relativeAngles(frame,turn)
   const at=frame.point(sub(pivot,rotate(seat,turn)))
   return {at,angles,pivot:frame.point(pivot),seat,base,travel,center,chain}
}
type Shoulders={carriage?:[Girdle,Girdle];span:number;build:number;left:V;right:V;lift:[number,number]}
export function neckModel(cfg:NeckStyle,girdle:Frame,turn:V,f?:Form,shoulders?:Shoulders) {
   const bust=!shoulders
   const mount=carryHead(girdle,cfg,turn,f,bust)
   const skull=frame(mount.at,mount.angles)
   const {point,vector}=girdle
   const span=shoulders?.span??1.56,build=shoulders?.build??.94
   const units=cfg.width*(1+(build-1)*.41)
   const rise=mount.center[1]
   const rear=f?.occiput.circle(.682)??[0,-.203,-.369] as V
   const occiput=skull.point(rear)
   const pivot=mount.pivot
   const half=span*(bust?.452:.425)*(1+(build-1)*.43)
   const flank=cfg.muscle
   const scaleZ=1+(build-1)*.78
   const flare=cfg.advance-.19
   // Width and the front and back extents are different functions.
   // The hollow over the breastbone, the throat, C7, and the hollow
   // under the occiput cannot be drawn with one conical frustum.
   const stations=[
      [0,half,.349*scaleZ,-.357*scaleZ],
      [.076,half*.846,.306*scaleZ,-.324*scaleZ],
      [.143,half*.646,.266*scaleZ,-.292*scaleZ],
      [.24,.304*units,.223,-.258],
      [.344,.215*units,.206,-.223],
      [.466,.183*units,.202,-.196],
      [.562,.176*units,.214,-.184],
      [.674,.176*units,.235,-.182],
      [.76,.187*units,.237,-.188],
      [.845,.201*units,.213,-.193],
      [.94,.204*units,.177,-.184],
      [1,.167,.139,-.146],
   ] as const
   const column=(i:1|2|3)=>profile(stations.map(row=>[row[0],row[i]]))
   const rearWidth=column(1),front=column(2),back=column(3)
   // Use the fitted rule between the neck below the mastoids and
   // the shoulder shelf. The arms and low edge still overlap.
   const rule=cfg.slope==='simple'?firstShoulder:fittedShoulder
   const upper=.744,lower=.114
   const headWidth=rearWidth(upper)
   const outer=half*.944
   const breadth=(t:number)=>{
     if(t>=upper)return rearWidth(t)
     if(t<=lower)return lerp(half,outer,(t/lower)**3)
     return lerp(headWidth,outer,shoulderRun((upper-t)/(upper-lower),rule))
   }
   const summit=rise-.111
   const height=(t:number)=>lerp(.013,summit,t)
   const twist=(t:number)=>ease((t-.088)/.912)
   const basis=(t:number)=>{
      const move=twist(t)
      const path=mount.chain
      const section=path?.local((height(t)-mount.base[1]+path.top[1])/path.top[1])
      const a:V=section?.turn??[turn[0]*move,turn[1]*ease((t-.405)/.595),turn[2]*ease((t-.338)/.662)]
      const fore=front(t),hind=back(t)
      const bias=(fore+hind)/2+(flare+(mount.seat[2]+.147)*.76)*ease((t-.08)/.81)
      const shift=section?.shift??mul(mount.travel,move)
      const lift=add([0,height(t),bias],shift)
      const anchor=add(mount.base,shift)
      // Pitch and bank change the plane of each section. Only the
      // last few centers follow the tiny arc inside the cranial ball.
      const blend=ease((t-.794)/.188)
      const center=mix(lift,add(anchor,rotate(sub(lift,anchor),a)),blend)
      return {a,center,depth:(fore-hind)*.5*lerp(1,units,ease((t-.14)/.28)*(1-ease((t-.76)/.24))),
         width:breadth(t)}
   }
   const axis=(t:number)=>point(basis(t).center)
   // Two heads share the upper belly. At the bottom they separate,
   // one at the manubrium, one farther out on the collarbone.
   const main=profile([[0,.062],[.068,.09],[.14,.124],[.207,.165],[.268,.234],
       [.32,.341],[.38,.524],[.5,.927],[.56,1.10],[.62,1.26],[.68,1.401],
       [.743,1.54],[.818,1.644],[.93,1.726],[1,1.803]])
   const angle=(t:number,branch:boolean)=>main(t)+(branch?.329*(1-ease((t-.089)/.487)):0)
   const at=(t:number,theta:number,r=1):V=>{
      const {a,center,depth,width}=basis(t)
      const x=Math.sin(theta),z=Math.cos(theta)
      const phase=Math.acos(clamp(z,-1,1)),sign=x<0?-1:1
      const s=shoulders?.lift[x>0?0:1]??0
      const load=1+clamp(turn[0]/85,-1,1)*.32*-sign
      const belly=bell(t-.53,.302)*(1-ease((t-.895)/.105))
      const muscle=flank*(.015*bell(phase-main(t),.213)*belly*load+
           .008*bell(phase-angle(t,true),.196)*bell(t-.337,.193))
      const larynx=cfg.throat*.016*bell(phase,.367)*bell(t-.52,.071)
      const hollow=-.019*bell(phase,.123)*bell(t-.112,.084)
      const trap=flank*.017*bell(phase-2.684,.324)*bell(t-.37,.374)
      const fibers=muscle+trap
      const cap=shoulders?.carriage?.[x>0?0:1]
      const extent=ease((width*Math.abs(x)/half-.15)/.779)
      const along=extent*bell(t-.078,.287)
      const yr=s*along+.038*bell(t-.153,.121)*Math.abs(x)**2
      const outward=lerp(1,cap?.lateral??1,along)
      const reach=(cap?.forward??0)*along
      const lift=.024*(1-z)*bell(t-.16,.21)
      const v:V=[x*(width+fibers)*r*outward,yr+lift,z*(depth+fibers)*r+hollow+larynx+reach]
      return point(add(center,rotate(v,a)))
   }
   const ring=(t:number,n=48)=>range(n,i=>at(t,tau*i/n))
   const levels=Array.from(new Set([0,.021,.047,.064,.076,.095,.114,.13,.15,.176,.211,.24,.274,.314,.344,
       .407,.466,.504,.532,.562,.605,.656,.706,.744,.76,.81,.845,.894,.94,.973,1])).sort((a,b)=>a-b)
   const skin=(n=48)=>levels.map(t=>ring(t,n))
   const notch=at(.067,0),c7=at(.197,Math.PI)
   const throat=at(.525,0),nape=at(.73,Math.PI)
   const rearAxis=(t:number)=>at(t,Math.PI)
   const side=(sign:number)=>{
      const name=sign>0?'left':'right'
      const mastoid=skull.point(f?.motor.mastoid(sign)??[sign*.24,-.178,-.188])
      const acromion=shoulders?.[name]??point([sign*.709,.051,-.064])
      const root=.067
      const key=(u:number)=>at(root+.047*Math.sin(u*Math.PI*.92)+.016*u,sign*lerp(.09,1.29,u))
      const medial=point(innerClavicle(span,build,sign))
      const join=.685
      const collar=(u:number):V=>{
          const v=key(u)
          if(u<.12)return mix(medial,v,ease(u/.12))
          return mix(v,acromion,ease((u-join)/(1-join)))
      }
      const sternum=collar(0),clavicle=collar(.245)
      const scm=(t:number,branch=false,u=0):V=>{
        const g=lerp(root,.926,t),b=at(g,sign*(angle(g,branch)+u/.21))
        const low=branch?clavicle:sternum
        const shaft=mix(low,b,ease(t/.148))
        return mix(shaft,mastoid,ease((t-.816)/.184))
      }
      const slope=(u:number,off=0):V=>{
        const t=lerp(.911,.043,u)
        const radian=lerp(2.793,1.779,ease((u-.257)/.726))+off/.33
        const path=at(t,sign*radian)
        return mix(mix(occiput,path,ease(u/.18)),acromion,ease((u-.79)/.21))
      }
      const length=(fn:(t:number)=>V)=>{
        const curve=sample(36,fn)
        return curve.slice(1).reduce((acc,q,i)=>acc+dist(q,curve[i]!),0)
      }
      return {name,sign,mastoid,sternum,clavicle,acromion,scm,collar,slope,
         sternumLength:length(t=>scm(t)),clavicleLength:length(t=>scm(t,true))}
   }
   const left=side(1),right=side(-1)
   return {at,axis,point,vector,skull,occiput,pivot,notch,c7,nape,throat,left,right,skin,ring,
      rearAxis,levels,girdle,seat:mount.seat,bust,breadth,upper,lower,rule}
}
export function bustNeck(f:Form|undefined,cfg:NeckStyle){
   return neckModel(cfg,frame(mul(chinAxis(cfg,true),-1)),O,f)
}
export type Neck=ReturnType<typeof neckModel>
