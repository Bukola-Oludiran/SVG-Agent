/** The hollow under a raised arm has two banks. Sweep a hollowed
 * section from the ribs to the moving humerus. Put the front and
 * rear ridges on the same surface so there is no through-hole. */
import {type Pose,type Side,signOf} from './pose'
import {limbSection,on} from './limb-section'
import {torsoModel} from './torso'
import {type V,X,Y,Z,add,sub,mul,dot,cross,norm,length,mix,lerp,rad,tau,clamp,cubic,range,sample} from './space'

const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
export function axilla(pose:Pose,side:Side,segment=limbSection(pose,side,true),chest=torsoModel(pose)){
   const {girdle:g,dimensions:s,measures:m}=pose
   const sign=signOf(side)
   const {root,upper,high}=segment
   const out=g.vector(mul(X,sign)),up=g.vector(Y),face=g.vector(Z)
   const cosine=clamp(-dot(up,upper),-1,1)
   const elevation=Math.acos(cosine)/rad
   const shadow=add(upper,up,cosine)
   const sweep=length(shadow)
   // The cuff stays continuous when the arm goes vertical.
   const lateral=dot(out,shadow)
   const plan=segment.fore
   const azimuth=plan.raise&&!plan.reach?plan.raise.plane*rad:undefined
   const aim=azimuth===undefined?norm(add(shadow,out,Math.max(0,.116-lateral))):
      add(mul(out,Math.cos(azimuth)),face,Math.sin(azimuth))
   const plane=norm(cross(aim,up))
   const inward=norm(cross(upper,plane))
   const front=mul(norm(cross(inward,upper)),sign)
   const ahead=dot(aim,face)
   const active=ease((elevation-14)/65)*ease((lateral+.48)/.43)
   const opening=ease((elevation-41)/81)*active
   const late=ease((elevation-84)/85)
   const fan=clamp((elevation-15)/142)
   const mass=lerp(.93,1.052,clamp((m.pectoral-.68)/.69))
   const origin=.621+.024*fan
   const under=(t:number,k:number,z:number)=>{
      const a=high(t)
      const v=add(mul(inward,k),front,z)
      return add(add(a.center,a.x,dot(a.x,v)*a.width),a.z,dot(a.z,v)*a.depth)
   }
   const rail=(u:number)=>{
      const k=Math.cos(tau*u),z=Math.sin(tau*u)
      const onEdge=Math.max(0,k)**2
      const back=Math.max(0,-z)
      const relief=Math.exp(-((z/.394)**2))*onEdge
      const q0=chest.at(origin+.061*z-.029*back,sign*(.25-.086*z-.038*ahead),.762+.179*k)
      const outer=.745+.346*k
      const bend=chest.at(.866+.043*fan+.038*z-.016*back,
          sign*(.25-.114*z-.054*ahead),outer+.022*back-.047*relief)
      const inside=ease((.18-k)/1.07)
      const arch=mix(chest.at(.90,.21*sign,.714),root,.168)
      const q1=mix(mix(mix(q0,root,.576),bend,active),arch,inside*.89)
      const wrap=lerp(.091,.045,late)-.029*back
      const w=.85*mass+.488*onEdge-.324*relief
      const sideDepth=1.38+.095*back+.074*m.pectoral
      const q2=mix(under(wrap,k*w*active,z*lerp(.45,sideDepth,active)),
           mix(root,acromion,.504),inside*.879)
      const q3=under(.294+.116*active+.034*late-.054*back,k*.906,z*.912)
      // Scoop between the two ridges. Carry the back bank farther
      // toward the triceps. A convex section here erased the hollow.
      const hill=(c:number,r:number)=>Math.exp(-(((z-c)/r)**2))*ease(k/.62)
      const bank=hill(-.46,.298),lip=hill(.479,.269),valley=hill(.017,.24)
      const lift=lerp(1,1.207,late)*opening*s.build
      const over=add(mul(out,.26),inward,.81)
      const backWing=add(add(mul(over,.093),front,.037),upper,-.033)
      const wing=add(mul(backWing,bank),over,.047*lip-.082*valley)
      return (t:number)=>{
         const q=cubic(q0,q1,q2,q3,t)
         const window=ease((t-.073)/.437)*(1-ease((t-.515)/.442))
         return add(q,wing,lift*window)
      }
   }
   const at=(t:number,u:number)=>rail(u)(t)
   const skin=(n=32,r=18)=>{
      const rails=range(n,i=>rail(i/n))
      return sample(r,t=>rails.map(f=>f(t)))
   }
   // Set the fabric in the plane across the hollow. Using the upper arm's
   // normal here can drive the cloth back inside the rear fold on a reach.
   // Cache only the last section. The tessellator walks one ring at a time.
   let section:{at:number;out:V;across:V;ease:number}|undefined
   const clothFrame=(t:number)=>{
      if(section?.at===t)return section
      const run=sub(at(clamp(t+.015),0),at(clamp(t-.015),0))
      const span=length(run)
      if(span<1e-9)return {at:t,out:inward,across:front,ease:0}
      const axis=mul(run,1/span)
      const edge=cross(axis,front),width=length(edge)
      if(width<1e-9)return {at:t,out:inward,across:front,ease:0}
      const out=mul(edge,sign/width)
      const across=mul(cross(out,axis),sign)
      // Let the inserted cloth lie flat as the section closes. A hard
      // reversal of the normal on a lowered arm would make a seam pop.
      const room=dot(out,sub(at(t,0),at(t,.5)))
      section={at:t,out,across,ease:ease((room-.019*s.build)/.10)*ease(width/.39)*ease(span/.023)}
      return section
   }
   const gusset=(t:number,u:number)=>{
      const v=at(t,u)
      if(t===0||t===1)return v
      const q=clothFrame(t)
      if(!q.ease)return v
      const side=Math.cos(u*tau),z=Math.sin(u*tau)
      const relief=Math.exp(-((z/.456)**2))*Math.max(0,side)**2
      const normal=add(mul(q.out,side),q.across,.42*z)
      // The line between neighbouring points can bridge a hollow. It
      // cannot shave a ridge. Keep only its outward component, without
      // pulling either bank across the other one.
      const pull=relief?mix(at(t,u-.076),at(t,u+.076)):v
      const lift=.74*opening*relief*Math.max(0,dot(normal,sub(pull,v)))
      const fall=Math.sin(t*Math.PI)**2*q.ease
      return add(v,normal,fall*(lift+(.019+.026*opening*relief)*s.build))
   }
   const edge=(t:number,isFront=true,off=0)=>{
     const a=lerp(.208,.122,ease(t))+.017*Math.sin(t*Math.PI)
     return at(t,(isFront?a:-a)+off)
   }
   const crest=(t:number,isFront=true)=>at(t,isFront?.078:-.079)
   // The lat approaches from behind. Its fold rolls forward below
   // teres major. The biceps appears between the two folds above.
   const latTurn=(t:number)=>at(t,lerp(-.041,-.023,ease((t-.234)/.537))-.011*Math.sin(t*Math.PI))
   const pecTurn=(t:number)=>at(t,lerp(.068,.118,ease((t-.205)/.627)))
   const roof=(t:number,rear=false)=>under(lerp(.216,.579,t),.99-.422*t,(rear?-.94:.94)*(.178+.616*t))
   // The underlying fan converges on a more anterior part of the
   // upper arm. The lat wraps into a shorter attachment beneath it.
   const pec=under(.25,.247,.576),lat=under(.155,.34,.278)
   const sideLine=(t:number)=>at(t,0)
   const sheet=(t:number,u:number,rear=false)=>{
      if(rear){
        const a=chest.at(.689-.45*ease(u/.61),sign*(.489-.167*ease((u-.414)/.586)),1.004,'muscle')
        const b=chest.at(.737-.271*ease(u),sign*(.445-.153*ease(u)),1.009,'muscle')
        const c=mix(mix(pose.joints[side+'Blade']!,ridge,.379),edge(.378,false),u)
        return cubic(a,b,c,mix(root,lat,.535+.465*u),t)
      }
      const a=chest.at(.691+.298*u,sign*(.023+.072*u**3),1,'muscle')
      const b=chest.at(.678+.376*u,
           sign*.114,1.019,'muscle')
      const c=mix(edge(.546),pose.joints[side+'Acromion']!,u)
      const d=mix(pec,root,.348*u)
      return cubic(a,b,c,d,t)
   }
   // A broad tent over the joint. The top edge takes its position
   // from the outer clavicle, acromion and spine of the scapula.
   // The narrow tip must lie on the shaft, even in the high reach.
   const cap=pose.limbs[side].cap
   const acromion=cap?.acromion??pose.joints[side+'Acromion']!
   const pit=at(.498,0)
   const collar=pose.cervical?.[side].collar(.73)??mix(pose.joints.notch!,acromion,.67)
   const blade=cap?.spine??pose.joints[side+'Scapula']!
   const ridge=mix(blade,acromion,.36)
   const head=add(root,up,.024)
   const thick=high(.146)
   // The deltoid ends on the lateral surface of the upper arm. The
   // orientation of the elbow carries that insertion around the shaft
   // in a forward reach. The clavicle and scapular spine stay behind.
   const lateralAt=(t:number,left:number,forward:number)=>{
      const a=high(t)
      return add(add(a.center,a.x,left*sign*a.width),a.z,forward*a.depth)
   }
   const insertion=on(high(.395),sign*.25)
   const seam=(t:number,rear=false)=>{
      const a=lerp(rear?.093:.055,.403,t)
      const edge=(rear?.408:.118)+(rear?-1:1)*(.141*ease(t)+.027*Math.sin(t*Math.PI))
      return on(high(a),sign*edge)
   }
   const deltoid=(t:number,u:number)=>{
     const k=Math.cos(tau*u),z=Math.sin(tau*u)
     const outer=Math.max(0,k),facing=Math.abs(z)
     const pull=mix(z>0?collar:ridge,acromion,1-facing)
     const seat=add(mix(pull,root,.161-.1*outer),up,.014*k)
     const bend=add(add(add(head,out,.132*(1-late)*outer),inward,-thick.width*(.727+.117*late)*k),
               face,z*thick.depth*1.264)
     const wing=mix(under(.211,-(.394+.954*k),z*1.537),lateralAt(.194,.354+1.025*k,z*1.513),.76)
     const point=lateralAt(.404,.823+.063*k,.158*z)
     return cubic(seat,bend,wing,point,t)
   }
   const cover=(n=26,r=19)=>sample(r,t=>range(n,i=>deltoid(t,i/n)))
   const cheek=(t:number,back=false)=>deltoid(t,(back?-1:1)*(.266+.065*Math.sin(Math.PI*t)-.098*t*t))
   return {opening,gusset,latTurn,pecTurn,roof,seam,deltoid,cover,cheek,collar,ridge,acromion,insertion,root,active,late,sign,at,rail,edge,crest,sheet,pit,sideLine,skin,pec,lat,elevation,front,inward,sweep,s}
}
export type Axilla=ReturnType<typeof axilla>
