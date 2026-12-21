/** Two rigid masses, joined at the waist. The breast is a field over
 * the lower pectoral plane. Elevating one arm pulls only that attachment.
 * Use the actual skin for clothing, sockets, lines and measured sections. */
import type {Pose} from './pose'
import {profile} from './sections'
import {trunkSections} from './trunk-sections'
import {signPow} from './forms'
import {type V,add,mix,lerp,rotate,clamp,tau,sample,sub,dot,cubic,X,Y} from './space'
const bell=(a:number,r:number)=>Math.exp(-((a/r)**2))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
export function torsoModel(pose:Pose){
  const {dimensions:s,angles,upperHeight:h,measures:m,girdle}=pose
  const build=s.build,shaped=!!s.physique
  const cross=trunkSections(pose.ribSpan,s.hips,shaped,build,m)
  const posture=(t:number)=>{
    const knot=clamp((t-.047)/.64),q=knot*knot*(3-2*knot)
    if(!shaped)return {orientation:mix(angles.pelvis,angles.chest,q),
      center:mix([0,t*h,0],pose.up(t*h),clamp((t+.03)/.46))}
    const arc=pose.arc
    if(arc&&arc.weight===1)return {orientation:arc.orientation(t),center:arc.center(t)}
    const fraction=ease((t-.116)/.418)
    const base=pose.basin.point([0,t*h,0])
    const ribs=girdle.point([0,(t-1)*h,0])
    const orientation=mix(angles.pelvis,angles.chest,fraction)
    const center=mix(base,ribs,fraction)
    // 'ribs' already includes the carried shoulder displacement.
    if(!arc)return {orientation,center}
    const origin=add(arc.shoulders,rotate([0,(t-1)*h,0],angles.chest))
    const delta=sub(arc.center(t),mix(base,origin,fraction))
    return {orientation:mix(orientation,arc.orientation(t),arc.weight),center:add(center,delta,arc.weight)}
  }
  const side=(sign:number)=>{
     const arm=pose.limbs[sign>0?'left':'right']
     const easeUp=ease(((arm.cap?.elevation??0)-18)/134)
     const rise=easeUp*.052+(arm.shrug-.311*easeUp)*.071
     const level=m.breastLevel+rise, center=m.breastSpread+.029*easeUp
     const pressure=(x:number,t:number)=>{
       const high=t-level
       const dx=(Math.abs(x)-center-.323*high)
       const band=high>0?.121+.023*easeUp:.069+.017*easeUp
       const wing=.284+(high>0?.026:0)
       return m.breast*bell(high,band)*bell(dx,wing)*(1-.185*easeUp)*ease((Math.abs(x)+.018)/.237)
     }
     return {rise,level,center,pressure,shrug:arm.shrug}
  }
  const left=side(1),right=side(-1)
  const at=(t:number,u:number,r=1,layer:'skin'|'muscle'|'base'='skin'):V=>{
    t=clamp(t,-.177,1.175)
    const {orientation,center}=posture(t)
    const a=u*tau,section=cross(t)
    // The obliques bridge the bottom ribs and the iliac crest.
    // Retain their fullness along the outside of the bending trunk.
    const cover=(pose.arc?.weight??0)*bell(t-.349,.149)
    const w=section.width*(1+.052*cover),d=section.depth*(1+.094*cover)
    const x=signPow(Math.sin(a),.93),z=signPow(Math.cos(a),.94)
    const upper=clamp((t-.79)*4.2)*Math.abs(x)
    const half=x>0?left:right
    const forward=signPow(Math.max(0,z),2)
    const lift=shaped?half.rise*Math.abs(x):0
    const pec=layer==='base'?0:.045*m.pectoral*Math.sin(Math.PI*Math.abs(x))*bell(t-.819-lift,.119)*forward
    const soft=layer==='skin'&&z>0?half.pressure(x,t)*Math.sqrt(z):0
    const abdomen=-.021*bell(x,.1)*forward
    const glute=(.047+.044*(pose.arc?.weight??0))*m.seat*Math.sin(Math.PI*Math.abs(x))*bell(t,.155)*Math.min(z,0)
    const wid=lerp(1,build,.47)
    return add(center,rotate([x*w*wid*r+x*.498*soft,half.shrug*upper,
      z*d*r+section.shift+pec+abdomen+glute+soft],orientation))
  }
  const section=(t:number)=>sample(56,u=>at(t,u))
  const bust=(sign:number)=>{
     const {center,level,rise}=sign>0?left:right
     const turn=Math.asin(center**(1/.93))/tau*sign
     const anchor=at(level,turn,1,'muscle')
     const surface=at(level,turn)
     const fold=(t:number)=>at(level-.082+.041*(2*t-1)**2+.089*t**4+.24*rise,
         lerp(.012,.205,t)*sign,1.002)
     return {anchor,surface,level,rise,turn,fold}
  }
  // Transfer the inner scapular border to the turning back. Its medial
  // end follows the scapular spine, its point follows the inferior angle.
  // A fixed line in trunk coordinates fails when the blade rotates.
  const shoulderBlade=(sign:number)=>{
     const cap=pose.limbs[sign>0?'left':'right'].cap
     if(!cap)return
     const x=girdle.vector(X),y=girdle.vector(Y)
     const behind=(q:V):V=>{
       const delta=sub(q,girdle.at)
       const u=dot(delta,x)*sign,v=dot(delta,y)
       let t=1+v/h,phase=.36
       for(let i=0;i<3;i++){
          const fraction=clamp(u/(cross(t).width*lerp(1,build,.47)),.015,.969)
          phase=.5-Math.asin(fraction**(1/.93))/tau
          const rise=cap.shrug*fraction*clamp((t-.79)*4.2)
          t=clamp(1+(v-rise)/h,.535,.946)
       }
       return at(t,phase*sign,1.003)
     }
     const a=mix(cap.inner,cap.acromion,.181)
     const b=mix(cap.spine,cap.inner,.543)
     const c=add(mix(cap.spine,cap.blade,.727),x,-sign*(.023+.043*cap.lift))
     const d=cap.blade
     const tail=mix(cap.blade,cap.pocket,.147)
     const border=(t:number)=>behind(t<.84?cubic(a,b,c,d,t/.84):mix(d,tail,(t-.84)/.16))
     const edge=(t:number)=>behind(mix(cap.spine,cap.acromion,t))
     return {border,edge}
  }
  return {at,posture,cross,section,bust,shoulderBlade}
}
/** A sloping oval cage with a high front notch and a low side arch.
 * Its stations are independent of breast tissue, fabric and arm lift. */
export function ribCage(pose:Pose){
   const {dimensions:s,upperHeight:h,measures:m,ribSpan:span}=pose
   const {point}=pose.girdle
   const broad=.405*span*lerp(1,s.build,.49),deep=.456*s.build*m.chestDepth
   const rim=(u:number)=>{
      const a=tau*u,x=Math.sin(a),z=Math.cos(a)
      const arch=.151*Math.max(z,0)**5+.044*Math.max(-z,0)
      return {x,z,t:.438+arch+.017*x*x}
   }
   const width=profile([[0,.827],[.18,.956],[.418,1],[.659,.947],[.868,.735],[1,.447]])
   const depth=profile([[0,.77],[.24,.955],[.466,1],[.724,.874],[1,.562]])
   const at=(v:number,u:number):V=>{
       const {x,z,t}=rim(u)
       const end=1.038-.048*z
       const ky=lerp(t,end,v)
       // Leave a posterior layer for serratus, the blade and the back
       // muscles. The bony guide is independent of arm elevation.
       const posterior=ease(-z/.72)
       const clearance=1-.084*posterior
       return point([broad*x*width(v)*(1+(m.lowerRibs-1)*(1-v)**2)*clearance,
         (ky-1)*h,z*deep*depth(v)*clearance-.026+v*.032])
   }
   const section=(v:number)=>sample(56,u=>at(v,u))
   const bar=(u:number)=>sample(32,v=>at(v,u))
   const side=(sign:number)=>{
      const rim=at(0,sign*.176)
      const collar=at(1,sign*.19)
      const flank=at(.427,sign*.25)
      return {rim,collar,flank}
   }
   return {at,section,bar,left:side(1),right:side(-1),breastbone:bar(0),keel:bar(.5)}
}
export type RibCage=ReturnType<typeof ribCage>
export type Torso=ReturnType<typeof torsoModel>
