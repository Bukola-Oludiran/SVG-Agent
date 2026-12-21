import {resolve} from 'node:path'
import {figureView,type View} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line} from '../direction/atlas.mts'
import {type V,sample,add,mix,close,lerp} from '../../../src/construction/space'
import {limbSection,armBones,limbPoint,type LimbSite} from '../../../src/construction'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
let b=banner('12','Elbow to thumb','Find the two ends of the elbow axis and the tip of the ulna.',
 'Keep the ulna steady as the radius rolls toward the thumb.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
const ring=(w:View,q:LimbSite,c='#819ea6')=>w.curve(t=>limbPoint(q,t),c,1.27,'5 4')
for(const [i,angle] of [0,55,91,137].entries()){
   const x=64+i*424
   const f=figureView(dir,'elbow-'+angle)
   const arm=limbSection(f.pose,'left',true),h=armBones(arm)
   const v=f.window(x,248,400,336,mix(arm.joint,arm.root,.059),222,.946)
   b+=small(x,221,'0'+(i+1)+'   /   '+angle+'°',bronze)+v.svg
   const a=add(arm.joint,arm.upper,-.596)
   const wrist=mix(arm.joint,arm.tip,.528)
   b+=v.path([a,arm.joint,wrist],'#7c979a',1.8,'7 5')
   b+=ring(v,arm.high(.728))+ring(v,arm.low(.322))
   b+=v.path(close(h.elbow),blue,2.6)
   b+=v.mark(h.medial,blue)+v.mark(h.lateral,blue)+v.mark(h.olecranon,red,6.55)
   if(i<3)b+=rule([x+412,210],[x+412,594])
}
b+=type(64,629,'The red point leaves the line as the elbow bends. Compare the straight upper arm with the offset mass of the forearm.',23,quiet)
b+=bar(64,667,1736)
for(const [i,pr] of [0,87,166].entries()){
   const x=64+565*i
   const f=figureView(dir,'rotate-'+pr)
   const arm=limbSection(f.pose,'left',true),h=armBones(arm)
   const v=f.window(x,767,539,341,mix(arm.joint,arm.tip,.776),219)
   b+=small(x,721,['05   /   PALM UP','06   /   TURN THROUGH','07   /   PALM DOWN'][i]!)+v.svg
   const width=(fn:(t:number)=>V,first:number,last:number,fill:string,edge:string)=>{
      const side=(sign:number)=>sample(32,t=>v.at(add(fn(t),arm.low(t).z,sign*lerp(first,last,t))))
      return line([...side(1),...side(-1).reverse()],edge,1.23,fill,'',true)+v.curve(fn,edge,1.57)
   }
   b+=width(h.ulnar,.057,.022,'#c1e3df',blue)+width(h.radial,.017,.049,'#fac5a5',red)
   b+=v.path([h.uTip,h.radialEnd],blue,2)
   b+=v.mark(h.ulnar(0),blue)+v.mark(h.radialStart,red)+v.mark(h.uTip,blue)+v.mark(h.radialEnd,red)
   const a=f.pin('left-arm-hand-thumb-cmc')
   const thumb=f.pin('left-arm-hand-thumb-0')
   b+=v.path([h.radialEnd,a,thumb],red,2.81,'4 3')+v.mark(a,red,4.2)
   b+=type(x,1162,['Two shafts run side by side.','The radius sweeps across the ulna.','The thumb turns over with the radius.'][i]!,22,quiet)
   if(i<2)b+=rule([x+553,706],[x+553,1198])
}
b+=footer('Top row, the red point is the elbow tip. Bottom row, the radius is red and the ulna is blue. Only the forearm rotation changes.')
writePlate(out,'12 Elbow to thumb','The elbow hinge and forearm rotation',b)
