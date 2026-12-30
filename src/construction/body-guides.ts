/** Use the same joints in the rough, the plate and the finished drawing.
 * These construction passes add no occluders to the scene. */
import type {Part} from './board'
import {type Pose,balanceOf,sides,signOf} from './pose'
import {type V,type P,sample,mix,add,dist,close,spline,tau,range,dot,X,Z} from './space'
import {bladeSection} from './blade-section'
import {ribCage,torsoModel} from './torso'
import {pelvicBasin} from './pelvis'
import {isBodyStage} from './ink-policy'

import {guideTools} from './guide-tools'
export function bodyGuides(p:Part,pose:Pose){
 const mode=p.board.options.scaffold
 const study=!!mode&&isBodyStage(mode)&&p.want('forms')
 const {dimensions:s,measures:m,joints:j}=pose
 if(!study&&!s.physique)return
 const pelvis=pose.pelvic??pelvicBasin(pose.basin,s.hips,s.build,{...m,socketSpan:.319/.298})
 const ribs=ribCage(pose),skin=torsoModel(pose)
 const {arc,pin}=guideTools(p)
 const full=mode==='figure-map',trunk=mode==='torso-map',basin=mode==='pelvis-map',cap=mode==='shoulder-map'
 const up=pose.cervical
 const w=p.world
 p.pin('pubic-arch',pelvis.apex)
 p.pin('promontory',pelvis.promontory)
 p.pin('tailbone',pelvis.tip)
 for(const key of sides){
   const channel=pelvis[key]
   p.pin(key+'-seat',channel.bottom)
   p.pin(key+'-hip-cup',channel.socket)
   p.pin(key+'-rib-rim',ribs[key].rim)
 }
 const gap=(a:V,b:V)=>p.size*dist(a,b)
 const chest=gap(ribs.left.flank,ribs.right.flank)
 const hip=gap(pelvis.left.crest,pelvis.right.crest)
 const shoulder=gap(j.leftAcromion!,j.rightAcromion!)
 p.measure('body-construction',{measures:m,units:'world',shoulder,chest,hip,ratio:shoulder/hip,
    pelvicInlet:sample(32,pelvis.inlet).map(w),arch:pelvis.arch.map(w),brim:pelvis.rim.map(w),
    sockets:[j.rightHip!,j.leftHip!].map(w),chestRim:ribs.section(0).map(w),
    waist:gap(skin.at(.316,.25),skin.at(.316,-.25)),
    flank:sides.map(k=>gap(ribs[k].rim,pelvis[k].crest))})
 if(!study)return
 const back=dot(p.cam.toEye(w(j.ribcage!)),p.vector(pose.girdle.vector(Z)))<0
 if(mode==='support-map'){
    const a=balanceOf(pose,s.phase==='airborne'?'none':s.support,w)
    const page=(x:P):P=>p.cam.plot([x[0],a.floor,x[1]])
    if(a.hull.length>=3)p.page('rough-axis',close(a.hull.map(page)),{layer:'forms',pen:'bone',weight:2})
    if(a.bearing){
      const pad=a.bearing
      const contact=p.cam.plot(pad.at)
      p.dot('rough-mark',contact,'forms',pad.counts?'accent':'bone',.014)
      if(pad.counts)p.page('rough-axis',[contact,page([pad.at[0],pad.at[2]])],{layer:'forms',pen:'accent',weight:1.68})
    }
    if(a.active.length){
      const drop=p.cam.plot(a.drop)
      p.page('rough-axis',[p.cam.plot(a.center),drop],{layer:'forms',pen:'accent',weight:1.92})
      p.dot('rough-mark',drop,'forms','accent',.008)
    }
    p.dot('rough-mark',p.cam.plot(a.center),'forms','bone',.011)
    for(const side of a.active){
       const pad=['Heel','Ball','Outer'].map(q=>j[side+q]!)
       arc(close(pad),'muscle',1.7)
       for(const q of pad)pin(q,'bone')
    }
    return
 }
 if(full){
   const head=(t:number,y:number):V=>pose.head.point([.389*Math.sin(t*tau)*Math.cos(y),.5*Math.sin(y),
      .446*Math.cos(t*tau)*Math.cos(y)])
   for(const level of [0,.194])arc(sample(38,t=>head(t,level)),'under')
   for(const a of [0,.25])arc(sample(52,t=>head(a,t*tau)),'bone',1.35)
   arc(sample(24,t=>head(0,t*Math.PI-Math.PI*.5)),'accent',1.66)
   arc(spline(pose.spine),'under',1.5)
 }
 if(full||trunk||cap||basin){
   if(!basin){
     for(const t of [0,.45,1])arc(ribs.section(t),t===.45?'under':'bone',t===0?1.75:1.29)
     for(const t of [.25,.75])arc(ribs.bar(t),'bone',1.47)
     arc(ribs.breastbone,back?'under':'accent',1.94)
     if(!full)arc(ribs.keel,back?'accent':'under',1.61)
     if(trunk){
       for(const t of [.237,.689])arc(ribs.section(t),'ghost')
       for(const u of [.115,.885,.37,.63])arc(ribs.bar(u),'under')
       for(const sign of [-1,1]){
          const anchor=skin.bust(sign)
          const to=pose.limbs[sign>0?'left':'right'].arm.root
          arc([ribs.at(.82,0),to,ribs.at(.135,0)],'muscle',1.24)
          if(m.breast>0){
             arc([anchor.anchor,anchor.surface],'accent',1.62)
             arc(sample(26,anchor.fold),'muscle',1.13)
             pin(anchor.surface,'accent')
          }
       }
     }
   }
   if(!cap){
     arc(pelvis.rim,'bone',1.92)
     arc(sample(46,pelvis.inlet),'under',1.44)
     arc(pelvis.plate,back?'accent':'bone',1.24)
     arc(pelvis.arch,'accent',1.73)
     for(const key of sides){
       const b=pelvis[key]
       arc(b.channel,'bone')
       arc([b.asis,b.socket,b.bottom],'bone')
       if(!full){
          arc([b.crest,b.socket,b.psis],'under')
          arc(b.brace,'bone')
          arc(b.lip,'muscle',1.5)
       }
       if(basin){
          for(const u of [.32,.65])arc(sample(24,t=>b.fan(t,u)),'under')
          arc([b.socket,j[key+'Trochanter']!,mix(b.socket,j[key+'Knee']!,.242)],'muscle',1.61)
          pin(b.bottom,'bone')
       }
       pin(b.asis)
       pin(b.socket,'bone')
       if(full||trunk){
          arc(spline([ribs[key].flank,skin.at(.316,signOf(key)*.25),b.crest]),'muscle',1.51)
       }
     }
     if(!basin){
       arc(spline([ribs.at(0,0),skin.at(.381,0),skin.at(.231,0),pelvis.front]),'accent',1.74)
       arc([pelvis.right.crest,pelvis.left.crest],'muscle',1.39)
     }
   }
 }
 if(full||cap||trunk){
   arc([j.rightAcromion!,j.leftAcromion!],'under',1.38)
   for(const side of sides){
     const arm=pose.limbs[side].arm
     const top=j[side+'Acromion']!,blade=j[side+'Blade']!,scap=pose.limbs[side].cap
     arc(up?sample(32,up[side].collar):[j.notch!,top],back?'under':'accent',1.94)
     if(up&&(cap||full))arc(sample(28,t=>up[side].scm(t)),'muscle',1.54)
     if(cap||back){
       const edge=scap?[scap.inner,scap.spine,blade,scap.pocket]:[j[side+'Scapula']!,blade,top]
       arc(close(edge),back?'bone':'under',1.7)
       if(scap)arc([scap.spine,top,scap.pocket,arm.root],'accent',1.81)
       if(up)arc(sample(32,t=>up[side].slope(t)),back?'muscle':'under',1.51)
     }
     if(cap){
       if(scap){
         const cut=bladeSection(pose,side)
         p.measure(side+'-blade-section',{
           tip:w(cut.tip),origin:w(cut.center),skin:cut.skin.map(w),ribs:cut.ribs.map(w),
           covered:cut.covered,complete:cut.complete,units:'world',
           clearance:{skin:p.size*cut.clearance.skin,ribs:p.size*cut.clearance.ribs},
         })
       }
       const end=mix(arm.root,arm.joint,.34)
       arc([j.notch!,top,j[side+'CapePin']!,j.c7!,j.notch!],'bone',1.35)
       arc([top,arm.root,end],'bone',1.69)
       const axis=pose.girdle.vector(X)
       arc(close(range(38,i=>add(add(arm.root,axis,.192*Math.cos(tau*i/38)),
          pose.girdle.vector([0,1,0]),.192*Math.sin(tau*i/38)))),'bone',1.28)
       pin(end,'muscle')
     }
     pin(arm.root,'bone',1.25)
     pin(top)
   }
   pin(j.notch!)
   if(back)pin(j.c7!,'bone')
 }
}
