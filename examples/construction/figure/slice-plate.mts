/** Three matched sections through the inferior angle of the scapula. */
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {figureView} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,blue,red,quiet,bronze,rule,line,dotAt,ink} from '../direction/atlas.mts'
import {type P,type V,close,mix,add,X} from '../../../src/construction/space'
import {bladeSection} from '../../../src/construction'

const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
let b=banner('11C','Around the ribs','Make a horizontal cut through the lower tip of the blade.',
 'Look down on that cut as the upper arm rises.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
for(const [i,elevation] of [18,101,168].entries()){
  const x=64+i*566,cx=x+269
  const a=figureView(dir,'female-back-'+elevation)
  const cap=a.pose.limbs.left.cap!,arm=a.pose.limbs.left.arm
  const cut=bladeSection(a.pose,'left',128)
  assert(cut.covered)
  const title=['AT REST','ABOVE LEVEL','OVERHEAD'][i]!
  b+=small(x,219,'0'+(i+1)+'   /   '+title,bronze)
  b+=small(x+524,219,elevation+'°',blue,'end')
  const v=a.window(x,251,535,484,[.284,2.368,0],215,.934)
  b+=v.svg
  const point=cap.blade
  b+=line(close([cap.inner,cap.spine,point,cap.pocket,cap.acromion]).map(v.at),blue,2.45,'#226f7c2b')
  b+=v.path([cap.spine,cap.acromion,cap.pocket,cap.shoulder],blue,2.22)
  b+=v.path([cap.medial,cap.acromion],bronze,2.7)
  b+=v.path([cap.shoulder,mix(arm.root,arm.joint,.298)],quiet,2.2,'5 3')
  b+=v.path(cut.skin,red,2.23,'6 5')
  for(const q of [cap.medial,cap.acromion])b+=v.mark(q,bronze,4.6)
  b+=v.mark(point,blue,8.8)
  b+=bar(x,757,x+535)
  b+=small(cx,807,'FRONT',quiet,'middle')
  const center:P=[cx,1010]
  const density=259
  const along=(q:V):P=>{
    const [u,z]=cut.top(q)
    return [cx-u*density,center[1]-z*density]
  }
  b+=line(cut.skin.map(along),ink,2.85,'#f2e5d6','',true)
  b+=line(cut.ribs.map(along),'#a17448',2.4,'#fffdf8','',true)
  b+=rule([cx,831],[cx,1152],quiet,1.67,'6 7')
  b+=rule(along(add(cut.center,X,-.577)),along(add(cut.center,X,.577)),'#bbb7b4',1.6,'7 8')
  b+=line([center,along(point)],blue,2.28,'none','6 5')
  b+=dotAt(center,quiet,4)+dotAt(along(point),blue,7.4)
  b+=small(cx,1195,'BACK',quiet,'middle')
  if(i<2)b+=rule([x+552,204],[x+552,1201])
}
b+=footer('The blue point is the same in both views. It travels between the rib cage in gold and the skin in black.')
writePlate(out,'11C Around the ribs','Three cuts through the torso at the lower tip of the shoulder blade',b)
