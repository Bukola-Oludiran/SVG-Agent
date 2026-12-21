import {resolve} from 'node:path'
import {figureView,type Study,type View} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,gold,bronze,rule,line,callout} from '../direction/atlas.mts'
import {type V,sample,mix,close,lerp} from '../../../src/construction/space'
import {axilla,type Axilla} from '../../../src/construction'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
let b=banner('11','When the arm goes up','Rotate the blade and lift the outer end of the collarbone.',
 'Then stretch the chest and back into two separate folds.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
function tone(q:V[],v:View,ink:string,alpha=.17){
   return `<g opacity="${alpha}">${line(q.map(v.at),ink,1,ink,'',true)}</g>`
}
function muscle(g:Axilla,v:View,back=false){
   const color=back?blue:red
   const curve=(u:number)=>sample(35,t=>g.sheet(t,u,back))
   const path=close([...curve(0),...curve(1).reverse(),...sample(24,u=>g.sheet(0,1-u,back))])
   let svg=tone(path,v,color,.19)+v.path(path,color,1.81)
   for(const u of [.25,.5,.75])svg+=v.path(curve(u),color,1.27,'5 4')
   svg+=v.curve(t=>g.edge(lerp(.12,.814,t),!back),color,3.89)
   if(back)svg+=v.mark(g.lat,color,5.3)
   else svg+=v.mark(g.pec,color,5.3)
   const edge=(u:number)=>sample(29,t=>g.deltoid(t,u))
   const cap=close([...edge(back?-.276:.276),...edge(0).reverse(),
      ...sample(12,t=>g.deltoid(0,t*(back?-.276:.276)))])
   svg+=tone(cap,v,'#eaa842',.43)+v.path(cap,gold,1.83)
   return svg
}
function blade(s:Study,v:View,ink=blue,filled=true){
   const c=s.pose.limbs.left.cap!,jw=s.pose.limbs.left.arm
   const path=close([c.inner,c.spine,c.blade,c.pocket,c.acromion])
   let body=filled?tone(path,v,ink,.19):''
   body+=v.path(path,ink,2.06)+v.path([c.spine,c.acromion,c.shoulder],ink,1.91)
   body+=v.path([c.medial,c.acromion],red,2.68)
   body+=v.path([c.shoulder,mix(jw.root,jw.joint,.283)],bronze,1.99,'6 4')
   for(const q of [c.acromion,c.medial])body+=v.mark(q,red,4.1)
   return body+v.mark(c.blade,ink,4.5)+v.mark(c.shoulder,ink,4)
}
b+=small(64,218,'01   /   CHEST TO ARM',red)+small(635,218,'02   /   THE HOLLOW BETWEEN')+small(1201,218,'03   /   BACK TO ARM')
const a=figureView(dir,'female-front-139'),m=figureView(dir,'underarm'),c=figureView(dir,'female-back-139')
const va=a.window(64,241,535,515,[.456,2.469,0],182)
const vm=m.window(634,241,535,515,[.561,2.47,0],260)
const vc=c.window(1201,241,535,515,[.561,2.069,0],152)
const ax=axilla(a.pose,'left'),mx=axilla(m.pose,'left'),cx=axilla(c.pose,'left')
b+=va.svg+vm.svg+vc.svg+rule([616,207],[616,849])+rule([1184,207],[1184,849])
b+=muscle(ax,va)+muscle(cx,vc,true)
b+=va.curve(t=>a.n.left.collar(t),bronze,2.49)+va.mark(a.n.left.acromion,bronze,4.9)
b+=vc.path([cx.ridge,c.j.leftBlade!,cx.lat],blue,1.93)+vc.mark(c.j.leftBlade!,blue,4.9)
for(const forward of [true,false]){
  const ink=forward?red:blue
  const edge=sample(30,t=>mx.edge(lerp(.123,.861,t),forward))
  const lip=sample(30,t=>mx.crest(lerp(.855,.123,t),forward))
  b+=tone([...edge,...lip],vm,ink,.235)+vm.path(edge,ink,3.36)+vm.path(lip,ink,1.73)
}
for(const t of [.322,.487,.682]){
   b+=vm.curve(u=>mx.at(t,lerp(-.175,.175,u)),quiet,1.49,'4 5')
}
b+=callout(vm.at(mx.edge(.512)),728,588,'Front',red,'end',20)
b+=callout(vm.at(mx.edge(.453,false)),1081,565,'Back',blue,'start',20)
b+=small(64,792,'PECTORALIS MAJOR',red)+small(635,792,'LOOK UP UNDER THE SAME ARM')+small(1201,792,'LATISSIMUS AND TERES MAJOR')
b+=type(64,831,'The chest fans out from the sternum.',22,quiet)
b+=type(635,831,'The two ridges enclose a shallow arch.',22,quiet)
b+=type(1201,831,'The back wraps toward the upper arm.',22,quiet)
b+=bar(64,866,1736)
for(const [i,angle] of [18,72,101,168].entries()){
  const x=64+i*424
  const f=figureView(dir,'male-back-'+angle)
  const v=f.window(x,931,400,271,[.63,2.398,0],151,.83)
  b+=small(x,909,'0'+(i+4)+'   /   '+angle+'°',bronze)+v.svg+blade(f,v)
}
b+=footer('Follow the blue point at the bottom of the blade. The red collarbone turns at the breastbone and keeps its length.')
writePlate(out,'11 When the arm goes up','The raised arm from the front, below and behind',b)
