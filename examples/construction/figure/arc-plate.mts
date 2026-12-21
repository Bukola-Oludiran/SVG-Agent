import {resolve} from 'node:path'
import {figureView} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line,frame,dotAt} from '../direction/atlas.mts'
import {type V,close,mix} from '../../../src/construction/space'
import {figurePose,constructionSchema,type Girdle} from '../../../src/construction'
import {reaching,lens} from './poses'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
let b=banner('11B','One height, three reaches','Hold the upper arm just above shoulder height.',
 'Bring the elbow forward and watch the blade slide outward.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
const body=constructionSchema.parse(lens(reaching('male',0,0),0)).items[0]!
if(body.type!=='figure')throw Error('Expected a figure')
const base=figurePose(body).limbs.left.cap!
const edge=(s:Girdle)=>close([s.acromion,s.inner,s.spine,s.blade,s.pocket])
for(const [i,plane] of [0,42,90].entries()){
   const x=64+i*566
   const a=figureView(dir,'arc-front-'+plane),c=figureView(dir,'arc-back-'+plane)
   const v=a.window(x,253,538,335,[1.206,2.451,.58],95)
   b+=small(x,222,['01   /   TO THE SIDE','02   /   ON THE DIAGONAL','03   /   STRAIGHT AHEAD'][i]!,bronze)+v.svg
   const hinge=c.pose.limbs.left.cap!
   const arm=c.pose.limbs.left.arm
   const g=c.window(x,647,538,345,[.303,2.282,0],185)
   b+=bar(x,611,x+538)+g.svg
   b+=g.path(edge(base),'#8c9da1',1.61,'5 5')
   b+=line(edge(hinge).map(g.at),blue,2.44,'#16788329','',true)
   b+=g.path([hinge.spine,hinge.acromion,hinge.pocket,hinge.shoulder],blue,2.22)
   b+=g.path([hinge.medial,hinge.acromion],red,2.35)
   b+=g.path([hinge.shoulder,mix(arm.root,arm.joint,.463)],bronze,2.34,'6 5')
   for(const pt of [hinge.medial,hinge.acromion])b+=g.mark(pt,red)
   for(const pt of [hinge.blade,hinge.inner,hinge.shoulder])b+=g.mark(pt,blue,5)
   const top=frame(x+128,1103,69,0,90,[.886,2.46,.551])
   const run=(ps:V[],color:string,w:number=1.85)=>line(ps.map(top.at),color,w)
   b+=run([base.medial,base.acromion],'#9ea6a2')
   b+=run([hinge.medial,hinge.acromion],red,2.88)
   b+=line(edge(hinge).map(top.at),blue,2.21,'#16788322','',true)
   b+=run([hinge.pocket,hinge.shoulder,arm.joint],quiet,3.59)
   b+=dotAt(top.at(hinge.medial),red)+dotAt(top.at(hinge.acromion),red)+dotAt(top.at(arm.joint),quiet)
   b+=small(x+285,1091,'PLAN VIEW',blue)
   b+=type(x+285,1131,plane+'° forward',27,quiet)
   if(i<2)b+=rule([x+552,212],[x+552,1197])
}
b+=footer('Both rows use the same poses. The grey triangle marks rest. Blue follows the blade. Red follows the collarbone. Elevation stays at 94°.')
writePlate(out,'11B One height','Side, oblique and forward reaches from three views',b)
