/** The corner line turns around the dental arch. The two lips have
 * separate cross-sections and meet along the same seam when shut. */
import type {Part} from './board'
import type {FaceStyle} from './head'
import type {designSurface} from './profile-form'
import {type V,type P,lerp,sample,clamp} from './space'
import {blend} from './media'
type Plane=ReturnType<typeof designSurface>
const exp=(a:number,w:number)=>Math.exp(-((a/w)**2))
const ease=(a:number)=>clamp(a)**2*(3-2*clamp(a))

export function oralModel(f:Plane,s:FaceStyle){
 const d=s.planes!,{core,lips}=f,{width,cut}=lips
 const halfGap=f.gap
 const bright=d.bite==='grin'||(d.bite==='auto'&&s.smile>.32&&s.mouth<.51)
 const show=d.bite!=='covered'&&(d.bite!=='auto'||s.smile>.17||!!s.acting&&s.mouth>.29&&s.purse<.44)&&halfGap>.0035
 const crest=(high:boolean)=>high?(f.upper-f.top)/f.upperR:(f.bottom-f.lower)/f.lowerR
 // A section leaves the wet edge, rounds the cushion and merges into
 // the facial plane. Column widths are angles on the dental cylinder.
 const lip=(t:number,high:boolean,q:number):V=>{
    const {x,y,a,gap,upperR,lowerR,wing,pillow,center,node}=cut(t)
    const h=y+(high?gap+upperR*q:-gap-lowerR*q)
    const central=high?f.top+f.upperR*q:f.bottom-f.lowerR*q
    const skin=f.socket(x,h)
    const fullness=high?(.0068*(center-1)+.005*(wing-2*exp(.391,.247))):
       .0072*(pillow-2*exp(.306,.308))
    const round=Math.sin(Math.PI*q)**.93
    const depth=(f.outline(central)-core.front)*(1-.68*a*a)
    const seat=core.depth(x)+depth+round*fullness*d.lipVolume
       -(.009+.0067*lips.smile)*a*a-.0095*node
    const leave=ease((q-.749)/.251)
    const corner=lerp(seat,Math.max(core.depth(x)-.023,skin+.0015),node)
    const z=lerp(corner,skin-.00055,leave)
    return [x,h,Math.min(f.outline(h)-.70*x*x,z)]
 }
 const inside=(t:number,part:number):V=>{
    if(part===1)return lip(t,true,0)
    if(part===-1)return lip(t,false,0)
    const a=lip(t,false,0),b=lip(t,true,0)
    const v=.5+.5*part
    const h=lerp(a[1],b[1],v)
    return [a[0],h,lerp(a[2],b[2],v)]
 }
 // The back wall turns out at the lip margins. Light crowns in front
 // of this wall are occluded by the nearer cheek and lip surfaces.
 const band=(t:number,v:number):V=>{
    const [x,y,z]=inside(t,v)
    const a=Math.abs(x)/width
    const high=core.upper.atX(x,.32)
    const rear=lerp(core.lower.atX(x,.35)[2]-.009,high[2]-.006,ease((y-core.upper.atY+.043)/.043))
    // The upper and lower seams roll into the aperture. Past that
    // short return the cheek masks the end of each dental arch.
    const edges=ease((1-Math.abs(v))/.268)
    const side=ease((.94-a)/.154)
    const center=lerp(z,Math.min(rear,z),side*edges)
    return [x,y,center]
 }
 const crown=(high:boolean,t:number,v:number):V=>{
    const a=lip(t,true,0),b=lip(t,false,0)
    const row=high?core.upper:core.lower
    const start=row.atX(a[0]),end=row.atX(a[0],1)
    const near=high?a:b
    const target=lerp(near[1],clamp(start[1],b[1],a[1]),v)
    const q=(target-start[1])/(end[1]-start[1])
    return [a[0],target,row.atX(a[0],clamp(q))[2]]
 }
 const dental=(t:number,v:number)=>crown(true,t,v)
 const lowerDental=(t:number,v:number)=>crown(false,t,v)
 const cavity=(t:number,v:number):V=>{
    const a=show?dental(t,1):inside(t,1)
    const b=show?lowerDental(t,1):inside(t,-1)
    const h=lerp(a[1],b[1],v)
    const q=cut(t)
    const fraction=q.gap<1e-8?0:clamp((h-q.y)/q.gap,-1,1)
    return [a[0],h,lerp(lerp(a[2],b[2],v),band(t,fraction)[2],4*v*(1-v))]
 }
 const tongue=(t:number,v:number):V=>{
    const x=(2*t-1)*width*.755
    const y=core.lower.atX(x)[1]
    return [x,y-.002+.015*(1-(2*t-1)**2)-.035*v,core.depth(x)-.061-f.motor.drop*.55]
 }
 // A corner tucks along the cheek instead of ending at a floating
 // tick. Both returns start on the same lip joint.
 const node=(side:number,t:number):V=>{
   const c=inside(side<0?0:1,0)
   const x=c[0]+side*(.0131*t-.0024*t*t)
   const h=c[1]+Math.sign(s.smile)*.0085*t*t
   const cheek=f.socket(x,h)+.0011
   return [x,h,Math.max(lerp(c[2],cheek,ease(t)),lerp(c[2],cheek,Math.sin(t*Math.PI/2)))]
 }
 const pads=([[-.384,1],[0,1],[.384,1],[-.299,0],[.299,0]] as const).map(([u,high])=>{
   const t=lips.across(u*width)
   return {t,high:!!high,point:lip(t,!!high,crest(!!high))}
 })
 const turns:[P,P]=[.286,.714].map(t=>lip(t,false,.85).slice(0,2)) as [P,P]
 return {inside,lip,band,width,turns,halfGap,dental,lowerDental,show,bright,tongue,cavity,crest,core,cut,node,pads,bed:f.bed}
}
export function drawMouth(p:Part,s:FaceStyle,m:ReturnType<typeof oralModel>,small:boolean){
 const {inside,lip,halfGap}=m
 const guides=p.board.options.scaffold==='feature-map'
 const steps=small?24:48
 const pigment=blend(s.color,'#922f40',.37)
 for(const top of [true,false]){
   const n=top?'upper':'lower'
   const sign=top?1:-1
   const rows=sample(steps,t=>{
      const ps=sample(small?6:12,q=>lip(t,top,q))
      // Sink the outer edge into the cheek. This strip closes the
      // abutment even where the cheek mesh samples a wider interval.
      const [x,y,z]=ps.at(-1)!
      ps.push([x,y,Math.min(z-.008,m.bed(x,y)-.031)])
      return top?ps.reverse():ps
   })
   // Pull the wet edge back into the cavity so that a profile never
   // has a see-through strip at the hinge.
   p.skin(n+'-lip-roll',rows,{wrap:false,cap:false,color:s.color,weight:.92,insideWeight:0,underlying:'cranium',pen:p.board.options.spot&&p.board.options.spot.line!=='even'?false:'rim',
        band:(_,j)=>((top?j>=(small?4:6):j<(small?3:7))?blend(pigment,s.color,top?.03:.22):s.color)})
   if(guides){
     for(const d of [0,.43,.82])p.guide('rough-map',sample(38,t=>lip(t,top,d)),'forms',d===0?'muscle':'bone',1.26)
     for(const t of [.146,.305,.5,.695,.854])p.guide('rough-side',sample(10,q=>lip(t,top,q)),'forms','under',1.18)
   }
   const pt=lip(.5,top,m.crest(top))
   p.pin('lip-'+n,pt)
   p.measure('lip-'+n+'-arc',sample(12,t=>lip(t,top,.41)).map(p.world))
   if(!top&&small)continue
   const seam=sample(steps,t=>inside(t,sign))
   if(top||halfGap>.0035)p.line(n+'-lip',seam,{pen:'line',weight:top?1.64:1.12,
      load:top?[.35,1.42,.71,.87,1.29,.9,.73,1.23,.16]:[.18,.72,.81,1.04,.57,.8,.14],lift:.0016})
 }
 if(halfGap>.0005){
   const surface={wrap:false,cap:false,pen:false as const,underlying:'cranium'}
   const levels=small?[1,.74,0,-.74,-1]:[1,.936,.875,.807,.732,.535,.35,.174,0,-.107,-.24,-.51,-.732,-.807,-.875,-.936,-1]
   const pocket=sample(steps,t=>levels.map(v=>m.band(t,v)))
   p.skin('parted',pocket,{...surface,color:'#511e30',inkFill:'#211923'})
   if(m.show)for(const high of [true,false]){
     const row=high?m.core.upper:m.core.lower
     const arc=.5-row.halfArc
     const arcRows=[0,arc*.5,...sample(small?22:44,t=>lerp(arc,1-arc,t)),1-.5*arc,1]
     // Both solids have closed end faces, a biting surface, front and
     // back walls. Even a profile is a view of the complete horseshoe.
     const teeth=arcRows.map(t=>{
       const band=[row.at(t),row.at(t,0,1),row.at(t,1,1),row.at(t,1),row.at(t,.31),row.at(t,.115)]
       return high?band.reverse():band
     })
     p.skin(high?'teeth':'lower-teeth',teeth,{cap:true,wrap:true,pen:false,color:high?'#fff8e5':'#f5e7c9',inkFill:'#fffdf7'})
     if(guides)p.guide('rough-mark',arcRows.map(row.edge),'forms',high?'accent':'bone',1.44)
   }
   if(!m.bright&&s.mouth>.42){
     const sheet=sample(small?16:32,t=>sample(4,v=>m.tongue(t,v)))
     p.skin('tongue',sheet,{...surface,color:'#df6856',inkFill:'#fff7ee'})
   }
 }
 if(!small){
    const base=sample(24,t=>lip(.371+.258*t,false,.606+.016*Math.sin(t*Math.PI)))
    if(s.acting&&s.mouth>.225){
       const rim=sample(31,t=>lip(.212+.576*t,false,.805-.13*Math.sin(Math.PI*t)))
       p.line('lip-return',rim,{load:[0,.25,.7,1.1,.58,.33,0],weight:1.37,lift:.00185})
    }
    p.line('lip-crease',base,{load:[0,.58,1.16,.69,0],weight:.98,lift:.0015})
    // A tapered accent follows the central saddle. The broad slopes
    // on either side remain open so the wet edge carries the smile.
    const ridge=sample(24,t=>lip(.343+.314*t,true,.282+.094*Math.sin(t*2*Math.PI)**2))
    p.line('lip-bow',ridge,{load:[0,.28,.91,.47,.84,.39,0],weight:.867,lift:.00125})
    for(const side of [-1,1]){
      if(s.smile>.205||s.smile<-.18){
        const turn=sample(14,t=>m.node(side,t))
        p.line('lip-corner',turn,{load:[.86,1.36,.74,.03],weight:1.38,lift:.0023})
      }
    }
 }
 for(const [i,q] of m.pads.entries())p.pin('lip-pad-'+(i+1),q.point)
 p.measure('mouth-volume',{width:2*m.width,open:2*halfGap,
   pads:m.pads.map(k=>p.world(k.point)),corners:[m.node(-1,0),m.node(1,0)].map(p.world),
   seam:sample(16,t=>inside(t,0)).map(p.world),upper:sample(10,v=>lip(.5,true,v)).map(p.world),
   lower:sample(10,v=>lip(.5,false,v)).map(p.world)})
}
