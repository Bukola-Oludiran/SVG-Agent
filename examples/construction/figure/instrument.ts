/** The live diagram, study plan and ink all share a camera. This module
 * also runs in a lightweight worker while the hand is on the slider. */
import {type ConstructionPlan,constructDrawing,drawingStage,figurePose,axilla,limbSection,
  limbPoint,ribCage,armBones,bladeSection} from '../../../src/construction'
import {figureItem,signOf} from '../../../src/construction/pose'
import {type P,type V,lerp,close,add,mix,camera,sample,tau,X,Y,Z} from '../../../src/construction/space'
import {mannequin,lens,type Model} from './poses'
import {group} from '../../../src/illustration/art'
import {compileToSvg} from '../../../src/compile/resolve'

export type State={
  side:'left'|'right';model:Model;both:boolean;coat:boolean;elevation:number;plane:number;
  bend:number;swivel:number;roll:number;shrug:number;az:number;el:number
}
export const start:State={side:'left',model:'female',both:false,coat:false,elevation:142,plane:16,
   bend:19,swivel:23,roll:63,shrug:0,az:26,el:-6}
export const makePlan=(c:State)=>{
   const hand={spread:.747,bends:[[2,7,3],[8,11,5],[14,16,8],[18,25,11]] as
     [[number,number,number],[number,number,number],[number,number,number],[number,number,number]]}
   const arm={raise:{elevation:c.elevation,plane:c.plane},bend:c.bend,
      swivel:c.swivel,pronation:c.roll,shrug:c.shrug,hand}
   const rest={raise:{elevation:14,plane:0},bend:17,pronation:53}
   const s=mannequin(c.model,{
     garment:c.coat?'unitard':'study',fabric:'#dd7b52',
     leftArm:c.both||c.side==='left'?arm:rest,rightArm:c.both||c.side==='right'?arm:rest,
     head:[c.side==='left'?-17:17,-2,0],story:'Follow the upper arm into the collarbone and shoulder blade.'})
   const plan=lens(s,c.az,c.el,.469)
   plan.size=2200
   plan.paper='#fffdf8'
   plan.camera={...plan.camera,span:12.32,target:[0,1.245,0]}
   if(c.coat)for(const side of ['left','right']){
      plan.items.push({id:side+'-sleeve',type:'drape',fold:'pinch',color:'#ce694a',
          crown:.242,radius:.258,endRadius:.143,fullness:1.025,hem:'#ffd774',
          bind:{figure:'model',a:side+'Shoulder',elbow:side+'Elbow',b:side+'Wrist'}})
   }
   return plan
}
const fmt=(x:number)=>+x.toFixed(3)
const red='#bb4727',blue='#106e79',aux='#957348'
export function draft(c:State){return draftFor(makePlan(c),c.side)}
/** Project the guides through a supplied plan, including an earlier camera. */
export function draftFor(plan:ConstructionPlan,side:State['side']){
   const actor=figureItem.parse(plan.items[0])
   const pc=camera(plan.camera),p=figurePose(actor),sign=signOf(side)
   const rig=p.limbs[side],tip=rig.arm,blade=rig.cap!,seg=limbSection(p,side,true)
   const a=axilla(p,side,seg),n=p.cervical!,upper=p.girdle
   const old=figurePose(figureItem.parse({...actor,[side+'Arm']:{raise:{elevation:14,plane:0}}})).limbs[side].cap!
   const before=old.shoulder,project=(q:V):P=>{
     const [x,y]=pc.plot(q)
     return [fmt(500+500*x),fmt(500-500*y)]
   }
   const ink=(pts:P[],color:string,w:number,dash='',fill='none',alpha=1)=>
       `<path d="M${pts.map(q=>q.join(' ')).join('L')}" fill="${fill}" stroke="${color}" stroke-width="${w}" opacity="${alpha}"${dash?' stroke-dasharray="'+dash+'"':''}/>`
   const path=(pts:V[],color=blue,w=1.32,d='',fill='none',opacity=1)=>ink(pts.map(project),color,w,d,fill,opacity)
   const mark=(q:V,color=blue,r=2.55)=>{
     const [x,y]=project(q)
     return `<circle cx="${x}" cy="${y}" r="${r}" fill="${color}" stroke="#fffdf8" stroke-width=".78"/>`
   }
   const edge=(b:typeof old)=>close([b.acromion,b.inner,b.spine,b.blade,b.pocket])
   const bladeMap=path(edge(blade),blue,1.05,'','#14707b24')
      +path([blade.spine,blade.acromion,blade.pocket,blade.shoulder],blue,1.15)
      +path([blade.medial,blade.acromion],red,1.73)
      +path([blade.shoulder,tip.joint,tip.tip],'#4d6274',1.25)
      +mark(blade.medial,red)+mark(blade.acromion,red)+mark(blade.blade)+mark(blade.shoulder)
      +mark(tip.joint,aux)+mark(tip.tip,aux)
   const ghost=path(edge(old),'#897970',.97,'3.2 2.9')
      +path([old.medial,old.acromion,before],'#897970',1.13,'3.2 2.9')+mark(before,'#897970',1.91)
   const cage=ribCage(p)
   let skeleton=path(cage.bar(0),'#b48655',1.01)+path(cage.section(.32),'#9da8a8',.747,'3 2')
   skeleton+=path(cage.section(.863),'#9da8a8',.76,'3 2')
   skeleton+=path([n.pivot,n.c7,n.notch],'#907153',.98,'3 2')
   const shoulder=skeleton+bladeMap
   // Keep the top view in the body's own frame while the large view turns.
   const cut=bladeSection(p,side)
   const slice=path(edge(blade),blue,1.22,'','#14707b29')+path([blade.medial,blade.acromion],red,1.36)
      +path(cut.skin,red,1.07,'3 2.4')+mark(blade.blade,blue,3.45)
   const overhead=(pt:V):P=>{
     const [x,z]=cut.top(pt)
     return [fmt(500-499*x),fmt(522-499*z)]
   }
   const pt=overhead(cut.tip)
   const overheadRibs=cut.ribs.map(overhead)
   const axis=overhead(cut.center)
   const axial=ink(cut.skin.map(overhead),'#322c37',5.5,'','#f4e6d6')+
     ink(overheadRibs,aux,4.1,'','#fffdf8')+
     ink([[500,194],[500,865]],'#927d65',2.8,'8 8')+
     ink([axis,pt],blue,3.7,'9 8')+
     `<circle cx="500" cy="522" r="6.1" fill="#927d65"/><circle cx="${pt[0]}" cy="${pt[1]}" r="13" fill="${blue}" stroke="#fffdf8" stroke-width="3.2"/>`
   const section={axial,covered:cut.covered,point:pt,clearance:cut.clearance}
   const rear=pc.toward[2]<0
   const wing=(back:boolean)=>{
      const color=back?blue:red
      const cut=(v:number)=>sample(25,t=>a.sheet(t,v,back))
      const outline=close([...cut(0),...cut(1).reverse(),...sample(20,t=>a.sheet(0,1-t,back))])
      const light=back!==rear
      let strokes=path(outline,color,.949,light?'3 2':'',color+(light?'0d':'23'),light?.659:1)
      for(const u of [.27,.5,.73])strokes+=path(cut(u),color,.739,'2.4 2.1','none',light?.557:.93)
      strokes+=path(sample(28,t=>a.edge(lerp(.162,.844,t),!back)),color,1.75,light?'4 2':'')
      strokes+=path(sample(18,t=>a.crest(lerp(.175,.855,t),!back)),color,.98)
      strokes+=mark(back?a.lat:a.pec,color)
      return strokes
   }
   const tent=sample(26,t=>a.deltoid(t,-.22))
   const cap=path(close([...tent,...sample(26,t=>a.deltoid(1-t,.22))]),aux,.931,'','#e2ac483e')
   let folds=wing(!rear)+wing(rear)+cap
   for(const k of [.3,.45,.597])folds+=path(sample(15,u=>a.at(k,lerp(-.157,.157,u))),aux,.756,'1.82 1.69')
   const anatomy=armBones(seg)
   let structure=path([blade.shoulder,tip.joint],'#4b545c',1.7)
   for(const t of [.17,.4,.71])for(const part of [seg.high,seg.low])
      structure+=path(sample(26,u=>limbPoint(part(t),u)),'#879da1',.83)
   structure+=path(sample(25,anatomy.radial),red,1.64)+path(sample(25,anatomy.ulnar),blue,1.64)
   structure+=path(close(anatomy.elbow),aux,1.33)
   for(const q of anatomy.elbow)structure+=mark(q,aux)
   const neck=path(sample(24,n.axis),'#876d53',1.04,'3 2')+mark(n.pivot,aux)
      +[n.right,n.left].map(q=>path(sample(26,t=>q.scm(t)),red,1.29)+
        path(sample(18,t=>q.scm(t*.59,true)),red,.88)+path(sample(25,t=>q.slope(t)),blue,1.48)+
        path(sample(21,t=>q.collar(t)),aux,1.11)+mark(q.mastoid,red)+mark(q.acromion,blue)).join('')
   const oval=(q:V,x:V,y:V,w:number,h:number)=>path(sample(40,t=>add(add(q,x,w*Math.cos(tau*t)),y,h*Math.sin(tau*t))),'#637887',1.38)
   let wire=oval(p.head.at,p.head.vector(X),p.head.vector(Y),.36,.487)+
      oval(p.head.at,p.head.vector(Z),p.head.vector(Y),.448,.487)+path(p.spine,'#637887',1.39)
   for(const t of [.035,.32,.549,.863])wire+=path(cage.section(t),'#83929c',1.31)
   for(const t of [0,.25,.5,.75])wire+=path(cage.bar(t),'#8199a1',1.21)
   wire+=oval(p.basin.at,p.basin.vector(X),p.basin.vector(Y),p.dimensions.hips*.5,.493)
   for(const k of ['left','right'] as const){
     const q=p.limbs[k].cap!
     wire+=path([q.medial,q.acromion,q.shoulder],'#8199a1',1.2)
     for(const arm of [true,false]){
       const tube=limbSection(p,k,arm)
       wire+=path([tube.root,tube.joint,tube.tip],'#607680',1.62)
       for(const side of [-.25,.25])for(const part of [tube.low,tube.high])
         wire+=path(sample(14,t=>limbPoint(part(t),side)),'#76898d',.97)
     }
   }
   const dot=project(n.notch),[u,v]=project(mix(upper.at,blade.shoulder,.55)),[u1,v1]=project(mix(tip.joint,tip.tip,.139))
   const whole=[0,0,1000,1000]
   const window=(x:number,y:number,span:number)=>[x-span/2,y-span/2,span,span].map(fmt)
   const views={full:whole,chest:window(u,v+6,275),arm:window(u1,v1,451),neck:window(dot[0],dot[1]-33,205)}
   const rise=fmt(blade.acromion[1]-old.acromion[1])
   return {shoulder,slice,section,folds,structure,neck,wire,ghost,views,rise,
      elevation:Math.round(blade.elevation),span:fmt(blade.bar),lift:fmt(blade.contact&&old.contact?blade.contact.border-old.contact.border:blade.swivel*sign),
      fore:fmt(blade.forward),depth:fmt(blade.tilt),reach:tip.tip.map(fmt),arm:[project(tip.root),project(tip.joint),project(tip.tip)]}
}
export type Diagram=ReturnType<typeof draft>
export function draw(c:State,rough:boolean) {
   const plan=makePlan(c)
   const submitted:ConstructionPlan=rough?drawingStage(plan,'figure-map'):plan
   const {document,report}=constructDrawing(submitted,'study-')
   document.root.children=[group('study',document.root.children)]
   const {svg,warnings}=compileToSvg(document)
   if(warnings.length||report.warnings.length||report.counts.clipped||!report.counts.paths)
       throw Error('Change the angle or lift to clear this view. '+[...report.warnings,...warnings].join(' '))
   const groups=svg.slice(svg.indexOf('<g '),svg.lastIndexOf('</svg>'))
   return {plan:submitted,groups,count:report.counts.paths,size:submitted.size!}
}
export type Drawing=ReturnType<typeof draw>
