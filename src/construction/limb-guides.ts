/** Joint landmarks stay in the actual drawing frame. A full rough
 * needs only direction and cross-sections. A local study can afford
 * the three bony points of the elbow or the two shafts of the shin. */
import type {Part} from './board'
import type {Pose,Side} from './pose'
import {on,type LimbSection,type LimbSite} from './limb-section'
import {armBones,legBones} from './long-bones'
import {guideTools} from './guide-tools'
import {close,sample,range,spline,mix,lerp} from './space'

export function limbGuides(p:Part,pose:Pose,side:Side,q:LimbSection,arm:boolean){
 const mode=p.board.options.scaffold
 const full=mode==='figure-map'
 const show=full||mode===(arm?'arm-map':'leg-map')
 const {high,low,root,joint,tip,corner,sign}=q
 const {arc,pin}=guideTools(p)
 const w=p.world
 const ring=(t:LimbSite,bold=false)=>arc(close(range(30,i=>on(t,i/30))),bold?'bone':'under',bold?1.43:1.1)
 if(show){
   arc([root,joint,tip],'bone',1.75)
   if(full){
      for(const s of [-.25,.25]){
         arc([on(high(.933),s),on(corner,s),on(low(.078),s)],'bone',1.47)
         arc([on(low(.933),s),on(low(1),s)],'bone',1.35)
      }
   }
   for(const site of [high(.131),high(.57),corner,low(.312),low(.91)])ring(site,site===corner)
   for(const track of [high,low]){
      for(const u of [-.25,.25])arc(sample(32,t=>on(track(lerp(.078,.933,t)),u)),'under',1.19)
      if(!full)for(const t of [.228,.614,.807])ring(track(t))
   }
   for(const q of [root,joint,tip])pin(q,'accent',1.27)
 }
 if(arm){
   const b=armBones(q)
   p.pin('olecranon',b.olecranon)
   p.pin('lateral-epicondyle',b.lateral)
   p.pin('medial-epicondyle',b.medial)
   p.pin('radial-head',b.radialStart)
   p.pin('radial-wrist',b.radialEnd)
   p.pin('ulnar-wrist',b.uTip)
   p.guide('ulna',sample(16,b.ulnar),'landmarks','bone')
   p.guide('radius',sample(26,b.radial),'landmarks','accent')
   p.measure('forearm',{pronation:q.fore.pronation,ulna:[w(b.ulnar(0)),w(b.uTip)],
     radius:[w(b.radialStart),w(b.radial(.5)),w(b.radialEnd)],elbow:b.elbow.map(w),
     radialCurve:sample(20,b.radial).map(w)})
   if(!show)return
   arc(close(b.elbow),'bone',1.82)
   if(full){
      arc(sample(26,b.winding),'accent',1.42)
      return
   }
   arc(spline(b.humerus),'muscle',1.49)
   arc(sample(28,b.ulnar),'bone',2.12)
   arc(sample(28,b.radial),'accent',2.35)
   for(const t of [0,.48,1])arc([b.ulnar(t),b.radial(t)],'bone',1.34)
   for(const k of [b.olecranon,b.medial,b.lateral,b.uTip])pin(k,'bone',1.2)
   for(const k of [b.radialStart,b.radialEnd])pin(k,'accent',1.29)
   arc(b.biceps,'muscle',1.38)
   arc(b.triceps,'muscle',1.38)
   arc(b.ridge,'bone',1.54)
   for(const line of [b.flexor,b.extensor])arc(line,'muscle',1.37)
   arc([b.medial,b.radial(.431)],'accent',1.1)
 }else if(show||pose.cervical){
   const b=legBones(pose,side,q)
   p.pin('patellar-center',b.shield)
   p.pin('tibial-tuberosity',b.tibial)
   p.pin('lateral-condyle',b.outward)
   p.pin('medial-condyle',b.inward)
   p.measure('lower-leg',{femur:b.femur.map(w),knee:b.shieldBody.map(w),tibia:sample(20,b.tibia).map(w),
     fibula:sample(20,b.fibula).map(w),ankle:[b.innerAnkle,b.outerAnkle].map(w)})
   if(!show)return
   arc(b.femur,'muscle',1.57)
   arc([b.inward,b.outward],'bone',1.71)
   arc(close(b.shieldBody),'accent',1.62)
   arc([b.innerAnkle,b.outerAnkle],'muscle',1.77)
   if(full)return
   arc(sample(28,b.tibia),'bone',1.9)
   arc(sample(28,b.fibula),'muscle',1.57)
   arc(b.crest,'accent',1.64)
   arc([high(.08).center,b.inward,b.outward],'under')
   arc(b.sling,'muscle',1.26)
   arc(b.calf,'muscle',1.24)
   for(const k of [b.innerAnkle,b.outerAnkle,b.outer,b.inward,b.outward])pin(k,'bone')
   for(const k of [b.shield,b.tibial])pin(k,'accent')
   for(const [t,ang] of [[.257,.316],[.386,-.326]] as const){
      const c=on(low(t),sign*ang)
      arc([mix(low(t).center,c,.25),c],'muscle',1.41)
      pin(c,'muscle')
   }
 }
}
