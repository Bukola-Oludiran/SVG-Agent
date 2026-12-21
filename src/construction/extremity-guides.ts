/** The guides use the same solved knuckle positions as the final
 * contours. Solving a new hand here would invalidate grip contacts. */
import type {Part} from './board'
import type {handSkeleton,footSkeleton} from './extremities'
import {type V,O,X,Y,add,mix,sub,norm,cross,perpendicular,close,sample,spline,tau,lerp} from './space'
import {guideTools} from './guide-tools'

type HandRig=ReturnType<typeof handSkeleton>
type FootRig=ReturnType<typeof footSkeleton>
export function handGuides(p:Part,model:HandRig,skin:V[][]){
   const step=p.board.options.scaffold
   const full=step==='figure-map',study=step==='hand-map'
   if(!study&&!full&&step!=='arm-map')return
   const {fingers,thumb,sign}=model
   const {arc,pin}=guideTools(p)
   const wrist=skin[skin.length-7]!,knuckles=skin[skin.length-2]!
   const i=(a:V[],u:number)=>a[Math.round(u*a.length)%a.length]!
   const plane=(a:V[])=>[.091,.417,.582,.757,.915].map(u=>i(a,u))
   const nodes=fingers.map(f=>f.joints[0]!)
   const tips=fingers.map(f=>f.joints[3]!)
   const thumbNodes=[thumb.root,...thumb.joints]
   const start=plane(wrist),end=plane(knuckles)
   const thumbEdge=sign>0?0:1
   const wedge=[start[thumbEdge]!,thumb.root,thumb.joints[0]!,nodes[0]!]
   const bridge=skin[skin.length-5]!
   const roof=i(knuckles,.75)
   p.pin('knuckle-ridge',roof)
   p.pin('thumb-hinge',thumb.root)
   p.measure('hand-construction',{carpals:start.map(p.world),knuckles:nodes.map(p.world),tips:tips.map(p.world),
     thumb:thumbNodes.map(p.world),wedge:wedge.map(p.world),joints:fingers.map(f=>f.joints.map(p.world))})
   arc(close(start),'bone',1.32)
   arc(close(end),'bone',1.33)
   for(const a of [0,1,3])arc([start[a]!,end[a]!],a===3?'accent':'bone',1.41)
   arc(close(wedge),'muscle',1.55)
   arc(spline(nodes),'accent',1.93)
   arc(thumbNodes,'accent',1.69)
   if(!study){
      for(const f of fingers)arc(f.joints,full?'under':'bone',1.29)
      return
   }
   for(const a of [2,4])arc([start[a]!,end[a]!],'under')
   for(const row of [bridge,skin[skin.length-4]!])arc(close(row),'under',1.06)
   arc([i(bridge,0),i(bridge,.75),i(bridge,.5)],'muscle',1.28)
   const thenar=i(bridge,sign>0?.91:.588)
   arc([thenar,thumb.joints[0]!,nodes[0]!,thenar,thumb.root],'muscle',1.28)
   for(const q of [thumb.root,thumb.joints[0]!,roof])pin(q,'accent')
   for(let j=1;j<4;j++)arc(spline(fingers.map(f=>f.joints[j]!)),j===3?'muscle':'under',1.27)
   const segments=(joints:V[],axis:V,r:number,thumb=false)=>{
     for(const [k,a] of joints.slice(0,-1).entries()){
       const b=joints[k+1]!,d=norm(sub(b,a)),u=perpendicular(d,axis),v=norm(cross(d,u))
       const radius=r*(1-.081*k)
       const ring=(t:number)=>sample(16,g=>add(add(mix(a,b,t),u,
           Math.cos(tau*g)*radius),v,Math.sin(tau*g)*radius*.927))
       arc([a,b],thumb?'accent':'bone',1.54)
       arc(ring(.122),'under',1.19)
       for(const sign of [-1,1])arc([add(a,u,sign*radius),add(b,u,sign*radius*.89)],'under',.95)
       pin(a,k===0?'accent':'bone',.799)
     }
   }
   for(const f of fingers){
     arc([[f.joints[0]![0]*.6,.134,-.02],f.joints[0]!],'bone',1.59)
     segments(f.joints,f.lateral,f.r)
   }
   segments(thumbNodes,thumb.axis,.064,true)
}

export const anklePoint=(sign:number,medial:boolean):V=>
   [sign*(medial?-.116:.116),medial?.02:-.039,medial?.034:-.006]

/** Carry the ankle, heel block and metatarsal break into the sole.
 * A foot on tiptoe rotates the tripod, not the direction of gravity. */
export function footGuides(p:Part,rig:FootRig,at:(z:number,u:number)=>V){
   const mode=p.board.options.scaffold
   const study=mode==='foot-map',whole=mode==='figure-map'
   if(!study&&!whole&&mode!=='leg-map')return
   const {heel,inner,outer,sign,toes}=rig
   const {arc,pin}=guideTools(p)
   const edge=(z:number,medial:boolean)=>at(z,(medial?sign:-sign)>0?.652:.848)
   const heelAxis:V=[0,-.063,-.129]
   const ankle=[anklePoint(sign,true),anklePoint(sign,false)]
   const base=toes.map(q=>q.joints[0]!)
   const breakLine=spline(base)
   const medial=[heel,...sample(19,t=>edge(lerp(-.093,.49,t),true)),inner]
   const lateral=[heel,...sample(19,t=>edge(lerp(-.093,.446,t),false)),outer]
   const arch=sample(26,t=>{
     const u=lerp(sign>0?.5:1,sign>0?1:.5,t)
     return mix(at(.338,u),at(.338,1-u),.557+.16*Math.sin(Math.PI*t))
   })
   const peak=medial.reduce((a,b)=>a[1]>b[1]?a:b)
   const plate=[heel,inner,outer]
   p.pin('arch-peak',peak)
   p.pin('heel-block',heelAxis)
   p.measure('foot-construction',{ankle:ankle.map(p.world),tripod:plate.map(p.world),
     rays:toes.map(q=>q.joints.map(p.world)),medial:medial.map(p.world),lateral:lateral.map(p.world),
     transverse:arch.map(p.world),break:base.map(p.world)})
   arc(ankle,'accent',1.96)
   arc(close(plate),'bone',1.62)
   arc([heelAxis,O,at(.306,.25),base[1]!],'muscle',1.74)
   arc([O,heel],'bone',1.35)
   arc(breakLine,'accent',1.94)
   for(const z of [-.144,.022,.427]){
      const box=[.103,.396,.596,.893].map(u=>at(z,u))
      arc(close(box),'under',1.35)
   }
   if(whole)return
   for(const pt of [...ankle,...plate])pin(pt,'accent')
   arc(medial,'accent',1.77)
   arc(lateral,'bone',1.64)
   if(!study)return
   for(const z of [.212,.524])arc(sample(36,t=>at(z,t)),'under',1.22)
   const section=(a:V,b:V)=>sample(28,u=>add(add(O,a,.117*Math.cos(tau*u)),b,.117*Math.sin(tau*u)))
   arc(section(X,Y),'bone',1.25)
   arc(section(Y,[0,0,1]),'bone',1.25)
   arc(arch,'muscle',1.8)
   arc(spline(toes.map(q=>q.joints.at(-1)!)),'muscle',1.46)
   for(const [i,toe] of toes.entries()){
      const pull=add(at(.221+.018*i,.252),X,sign*(i-1.7)*.057)
      arc([pull,...toe.joints],i?'bone':'accent',1.55)
      for(const q of toe.joints.slice(0,-1))pin(q,i?'bone':'accent',.712)
   }
   pin(peak,'accent',.937)
}
