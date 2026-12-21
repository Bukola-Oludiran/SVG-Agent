/** Construction layers for a volume portrait. All marks and report
 * positions pass through the same head transform as the final ink. */
import type {Part,Pen} from './board'
import type {FaceStyle} from './head'
import type {designSurface} from './profile-form'
import {type V,add,Y,sample,lerp} from './space'
import {earModel} from './auricle'
import {jawModel} from './jaw'
import {jawOutline} from './jaw-outline'
import {oralModel} from './oral'
type Volume=ReturnType<typeof designSurface>
type Mark=(q:V,pen?:Pen)=>void
type Ear=ReturnType<typeof earModel>
export function rootGuide(p:Part,e:Ear){
 for(const u of [0,1])p.guide('rough-cap',sample(32,t=>e.rootAt(u,t)),'forms',u?'muscle':'accent',1.17)
 for(const t of [.0,.25,.5,.75])p.guide('rough-mark',[e.rootAt(0,t),e.rootAt(1,t)],'forms','under',.91)
 p.guide('rough-side',[e.bowl,e.canal],'forms','bone',1.34)
}
export function skullGuide(p:Part,f:Volume,s:FaceStyle,sign:number,mark:Mark){
 const o=f.occiput,e=earModel(f,s.planes!,sign)
 // These points agree only in the true side projection. The rear arc
 // lives on the median. The ramus is on the near side of the face.
 const y=o.join[1]
 const corner:V=[sign*f.bone.angleX(y,f.width(y)),y,f.bone.rail(y)]
 const edge=sample(80,t=>o.circle(o.limit*t))
 p.guide('rough-cap',sample(128,t=>o.circle(4*t)),'forms','under',1.12)
 for(const t of [0,1])p.guide('rough-axis',[o.circle(t),o.circle(t+2)],'forms','bone',1.14)
 p.guide('rough-side',edge,'forms','accent',1.85)
 p.guide('rough-side',[o.join,corner],'forms','ghost',1.14)
 p.guide('rough-side',jawOutline(f,p.plot,sign),'forms','muscle',1.4)
 for(const a of [o.center,o.bottom,o.pole,o.join])mark(a)
 mark(e.bottom,'bone')
 p.measure('skull-ruler',{center:p.world(o.center),radius:o.radius,back:p.world(o.pole),
   low:p.world(o.bottom),earBase:p.world(e.bottom),return:p.world(o.join),ramus:p.world(corner),
   clearance:e.bottom[1]-y,screen:[o.join,corner].map(p.plot),angle:o.limit*90})
}
export function mandibleGuide(p:Part,f:Volume,s:FaceStyle,sign:number,mark:Mark){
 const j=jawModel(f,s)
 const side=sign<0?j.right:j.left,far=sign<0?j.left:j.right
 p.guide('rough-axis',[far.fixed,side.fixed],'forms','under',1.14)
 p.guide('rough-side',far.lowerRun,'forms','ghost',1)
 p.guide('rough-cap',sample(22,j.cut),'forms','accent',1.35)
 p.guide('rough-side',side.lowerRun,'forms','muscle',1.7)
 p.guide('rough-map',side.topRun,'forms','bone',1.22)
 p.guide('rough-side',side.temple,'forms','bone',1.54)
 p.guide('rough-cap',sample(28,side.socket),'forms','under',1.14)
 p.guide('rough-cap',sample(28,side.head),'forms','muscle',1.26)
 p.guide('rough-side',side.cheek,'forms','accent',1.32)
 p.guide('rough-axis',[j.tip,f.motor.seat],'forms','accent',1.44)
 for(const row of [f.core.upper,f.core.lower]){
    p.guide('rough-map',sample(64,t=>row.at(t,1)),'forms','under',1.03)
 }
 p.guide('rough-map',[side.mastoid,side.canal,side.fixed],'forms','under',1)
 for(const q of [side.mastoid,side.canal,j.median])mark(q,'bone')
 for(const q of [side.condyle,side.gonion,side.chin,f.motor.seat])mark(q)
 p.measure('jaw-ruler',{side:side.id,earCanal:p.world(side.canal),mastoid:p.world(side.mastoid),
   socket:p.world(side.fixed),condyle:p.world(side.condyle),angle:p.world(side.gonion),
   corner:p.world(side.angle),body:side.lowerRun.map(p.world),cheek:side.cheek.map(p.world),
   bridge:side.temple.map(p.world),diagnostic:j.offsets})
}
export function toothGuide(p:Part,f:Volume,s:FaceStyle,mark:Mark,bare:boolean){
 const m=oralModel(f,s),c=m.core
 const seat=f.point(0,-.22),chin=f.point(0,f.fold),mid=c.barrel(.5,.5)
 const axis:V=[0,mid[1],c.center]
 if(bare){
   p.guide('rough-axis',[add(axis,Y,c.base-mid[1]-.025),add(axis,Y,c.roof-mid[1]+.025)],'forms','bone',1.02)
   for(const v of [0,1])p.guide('rough-side',[c.barrel(0,v),c.barrel(1,v)],'forms','ghost',1.02)
 }
 for(const v of bare?[0,.25,.5,.75,1]:[0,.5,1]){
    p.guide('rough-cap',sample(60,t=>c.barrel(t,v)),'forms',bare?'under':'ghost',v===0||v===1?1.3:.89)
 }
 for(const t of bare?[0,.125,.25,.375,.5,.625,.75,.875,1]:[0,.5,1])
    p.guide('rough-side',[c.barrel(t,0),c.barrel(t,1)],'forms',bare?'under':'ghost',1)
 for(const high of [true,false]){
    const row=high?c.upper:c.lower
    const pen=high?'muscle':'bone'
    for(const v of bare?[0,1]:[0]){
       const ps=sample(76,t=>row.at(t,v,0))
       if(bare)ps.push(...sample(76,t=>row.at(1-t,v,1)),ps[0]!)
       p.guide('rough-map',ps,'forms',v?'under':pen,v?1.12:1.54)
    }
    if(bare)for(const t of [0,.14,.32,.5,.68,.86,1])
       p.guide('rough-mark',[row.at(t,1),row.at(t),row.at(t,0,1)],'forms',pen,1.03)
    if(!bare){
       p.guide('rough-map',sample(46,t=>m.lip(t,high,m.crest(high))),'forms',high?'accent':'muscle',1.68)
       for(const t of [.18,.36,.5,.64,.82])p.guide('rough-mark',sample(12,u=>m.lip(t,high,u)),'forms','under',1.02)
    }
 }
 const corners=[m.inside(0,0),m.inside(1,0)]
 if(bare){
   for(const row of [c.upper,c.lower])for(const t of [0,.5,1])mark(row.at(t),'accent')
 }else{
   p.guide('rough-axis',sample(88,t=>f.point(0,lerp(f.yAt(-.485),-.171,t))),'forms','under',1.22)
   for(const v of [seat,chin,...corners])mark(v)
   for(const pad of m.pads)mark(pad.point,pad.high?'accent':'muscle')
 }
 const rails=(r:typeof c.upper)=>({outer:sample(28,t=>p.world(r.at(t))),inner:sample(28,t=>p.world(r.at(t,0,1)))})
 p.measure('dental-ruler',{root:p.world(seat),fold:p.world(chin),crests:[f.upper,f.lower],radius:c.radius,
    shell:[c.barrel(0,.5),mid,c.barrel(1,.5)].map(p.world),axis:p.world(axis),
    center:p.world(m.inside(.5,0)),corners:corners.map(p.world),teeth:m.show,pads:m.pads.map(a=>p.world(a.point)),
    upper:rails(c.upper),lower:rails(c.lower)})
}
