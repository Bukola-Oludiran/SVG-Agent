/** The two turn studies and the section viewer use the actual rig. Nothing
 * is measured from pixels. Head units are crown-to-chin heights. */
import {constructionSchema,camera,headSurface,earModel,oralModel,type ConstructionPlan} from '../../../src/construction'
import {sample,type P,type V,mix} from '../../../src/construction/space'
type Plot=(q:V)=>P
const rim='#b94422',bowl='#087086',grey='#64646d',trim='#3b3143',green='#12716b'
const fmt=(x:number)=>+x.toFixed(2)
const xy=(q:P)=>q.map(fmt).join(' ')
const path=(ps:P[],c:string,w:number,fill='none',a=1,dash='')=>
  `<path d="M${ps.map(xy).join('L')}" stroke="${c}" fill="${fill}" stroke-width="${fmt(w)}" opacity="${a}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
const mark=([x,y]:P,c:string,r:number)=>`<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${fmt(r)}" fill="${c}" stroke="#fff" stroke-width="${fmt(.32*r)}"/>`
export function model(input:ConstructionPlan){
 const plan=constructionSchema.parse(input)
 const head=plan.items[0]!
 if(head.type!=='head'||!head.planes)throw Error('Select a volume study.')
 const f=headSurface(head).planes!
 const sign=plan.camera.azimuth>0?1:-1
 const e=earModel(f,head.planes,sign),m=oralModel(f,head)
 const cam=camera(plan.camera),size=plan.size
 const density=size/plan.camera.span,az=plan.camera.azimuth
 const project:Plot=q=>{
    const [x,y]=cam.plot(q)
    return [(1+x)*size/2,(1-y)*size/2]
 }
 const crop=(center:V,span:number):[number,number,number,number]=>{
   const [x,y]=project(center),k=density*span
   return [fmt(x-k/2),fmt(y-k/2),fmt(k),fmt(k)]
 }
 const lip:V=[0,f.seam+.007,.363]
 // Keep part of the nose and chin in the crop. Move towards the cheek
 // in profile so the visible side of the mouth stays near the middle.
 const mouthCenter=mix(lip,[0,f.seam+.016,.339],Math.abs(Math.sin(az*Math.PI/180)))
 const earCenter=mix(e.top,e.bottom,.51)
 const boxes={head:[0,0,size,size],mouth:crop(mouthCenter,.399),ear:crop(earCenter,.347)}
 return {f,e,m,project,size,density,boxes,az,sign}
}
type Head=ReturnType<typeof model>
export function inspection(data:Head){
 const {e,m,project:plot,density,boxes,sign,az}=data
 const s=density*.0036
 const strip=(fn:(t:number)=>V,ink:string)=>path(sample(40,t=>plot(fn(t))),ink,s*.83,'none',.88)
 const ends=(q:V,c:string)=>mark(plot(q),c,1.69*s)
 let lip=''
 for(const high of [true,false]){
    const c=high?rim:bowl
    lip+=strip(t=>m.lip(t,high,m.crest(high)),c)
    for(const t of [.24,.5,.76])lip+=strip(v=>m.lip(t,high,v),c)
 }
 lip+=strip(t=>m.inside(t,0),grey)+ends(m.inside(0,0),rim)+ends(m.inside(1,0),rim)
 lip+=ends(m.lip(.5,true,m.crest(true)),rim)+ends(m.lip(.5,false,m.crest(false)),bowl)
 let ear=''
 for(const u of [-1,1])ear+=strip(t=>e.at(t,u),rim)
 for(const v of [.24,.49,.73])ear+=strip(t=>e.around(v,t),bowl)
 ear+=path([plot(e.top),plot(e.bottom)],grey,s*.83,'none',.87,'9 7')+
      ends(e.top,rim)+ends(e.bottom,rim)+ends(e.at(.47,.06),bowl)
 const [near,mid,far]=[sign<0?0:1,.5,sign<0?1:0].map(t=>plot(m.inside(t,0))[0]) as V
 const ratio=Math.abs(az)<60?Math.round(100*Math.abs((far-mid)/(mid-near))):null
 return {boxes,ratio,lip,ear}
}
export type Inspection=ReturnType<typeof inspection>
/** Sample one vertical lip column or one horizontal ear section.
 * For the lip, v runs across its width. For the ear it runs up its axis. */
export function mapStudy(kind:'mouth'|'ear',views:Head[]){
 const {e,m,f}=views[0]!
 const oral=kind==='mouth'
 const lineSet=(t:number,plot:Plot,scale:number,cut=false)=>{
   const points=(fn:(u:number)=>V,n=20)=>sample(n,u=>plot(fn(u)))
   const pin=(q:V,c:string)=>mark(plot(q),c,scale*5.25)
   const stroke=(q:P[],c:string,w=2.9)=>path(q,c,scale*w)
   if(oral){
     const upper=points(u=>m.lip(t,true,u)),lower=points(u=>m.lip(t,false,u))
     const hollow=points(u=>m.band(t,1-u*2))
     const section=(high:boolean)=>m.lip(t,high,m.crest(high))
     let contour=''
     if(cut){
        const x=m.inside(t,0)[0]
        const pad=points(u=>[x,-.423+.216*u,f.bed(x,-.423+.216*u)],82)
        contour=path(pad,grey,scale*1.7,'none',.83,'6 5')
        for(const top of [true,false]){
           const a=m.lip(t,top,0),b=m.lip(t,top,1)
           const support=points(u=>{const y=a[1]*u+b[1]*(1-u);return [x,y,f.bed(x,y)]})
           contour+=path([...(top?upper:lower),...support],'none',0,top?'#f1c5a8':'#a4dae2',.81)
        }
     }
     return contour+stroke(hollow,trim,1.8)+stroke(upper,rim)+stroke(lower,bowl)+pin(section(true),rim)+pin(section(false),bowl)
   }
   const cup=points(u=>e.at(t,Math.sin(Math.PI*(u-.5))),56)
   const back=points(u=>e.at(t,Math.sin(Math.PI*(.5-u)),false),40)
   const ridge=points(u=>e.at(t,-.96+.55*u))
   return (cut?path([...cup,...back],grey,1.65,'#dceee8'):path(back,green,scale*1.8,'none',.69,'6 5'))+
     stroke(cup,bowl)+stroke(ridge,rim,3.75)+pin(e.at(t,-.73),rim)+pin(e.at(t,.045),bowl)
 }
 const section:Plot=oral?([,y,z])=>[181+(z-.36)*1540,174-(y+.313)*1540]
     :([x,,z])=>[185+(z-e.origin[2]+.011)*1720,173+(x-e.origin[0]+.014)*1720]
 return Array.from({length:37},(_,index)=>{
   // The lip uses a sine parameter. Invert the actual width so the
   // displayed percentage and the section on the frontal drawing agree.
   const fraction=.05+.9*index/36
   let t=fraction
   if(oral){
     const x=(2*fraction-1)*m.width
     let a=0,b=1
     for(let i=0;i<34;i++){
       if(m.inside(t,0)[0]<x)a=t
       else b=t
       t=(a+b)*.5
     }
   }
   const marks=views.map(({project,boxes})=>lineSet(t,project,boxes[kind][2]/343))
   const slice=lineSet(t,section,1,true)
   const span=oral?m.inside(t,1)[1]-m.inside(t,-1)[1]:Math.abs(e.at(t,-.73)[0]-e.at(t,.045)[0])
   const q=oral?m.inside(t,0):e.at(t,.045)
   const dim=oral?0:1
   const positions=views.map(({project,boxes})=>(project(q)[dim]-boxes[kind][dim])/boxes[kind][2])
   return {marks,slice,positions,percent:+(100*fraction).toFixed(1),span:+(span*100).toFixed(2)}
 })
}
