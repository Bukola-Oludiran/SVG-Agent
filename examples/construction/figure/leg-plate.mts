import {resolve} from 'node:path'
import {figureView,type View} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line} from '../direction/atlas.mts'
import {mix,close} from '../../../src/construction/space'
import {limbSection,legBones,limbPoint,type LimbSite,type LegBones} from '../../../src/construction'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
let b=banner('13','Knee to ankle','Carry the thigh from the hip socket to the knee.',
 'Pass the kneecap over the bend. Offset the two ankle bones.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
const wrap=(v:View,q:LimbSite)=>v.curve(t=>limbPoint(q,t),'#78999f',1.39,'4 5')
const cap=(v:View,k:LegBones)=>{
  let s=v.path([k.inward,k.outward],blue,2.47)
  for(const q of [k.inward,k.outward])s+=v.mark(q,blue,4.91)
  s+=line(close(k.shieldBody).map(v.at),red,2.21,'#f6cec0','',true)+v.mark(k.shield,red,4.66)
  return s
}
for(const [i,az] of [52,57,77,133].entries()){
  const x=64+i*424,g=figureView(dir,'knee-'+az)
  const q=limbSection(g.pose,'left',false),k=legBones(g.pose,'left',q)
  const v=g.window(x,244,400,326,mix(q.joint,mix(q.tip,q.root),.157),224)
  b+=small(x,218,'0'+(i+1)+'   /   '+Math.round(q.c.bend)+'°   '+['THREE-QUARTER','BEND','PROFILE','FROM BEHIND'][i],bronze)+v.svg
  b+=wrap(v,q.high(.779))+wrap(v,q.low(.239))
  b+=v.path([mix(q.joint,q.root,.329),q.joint,mix(q.joint,q.tip,.342)],blue,1.98,'5 5')
  b+=cap(v,k)
  if(i<3)b+=rule([x+412,210],[x+412,570])
}
b+=bar(64,605,1736)
for(const [i,az] of [16,77,160].entries()){
  const x=64+i*565
  const g=figureView(dir,'knee-'+az)
  const q=limbSection(g.pose,'left',false),k=legBones(g.pose,'left',q)
  const v=g.window(x,688,538,431,i===1?mix(q.joint,q.tip,.519):mix(q.joint,q.tip,.176),i===1?128:91)
  b+=small(x,659,['05   /   THE THIGH ANGLES IN','06   /   THE FRONT OF THE SHIN','07   /   THE OUTSIDE ANKLE'][i]!)+v.svg
  b+=v.path(k.femur,blue,2)+v.mark(k.outer,blue)+v.mark(q.root,blue)
  b+=v.path(k.sling,'#9c604e',1.33,'5 4')+wrap(v,q.high(.455))
  b+=v.curve(k.tibia,blue,3.28)+v.curve(k.fibula,red,2.26)+cap(v,k)
  b+=v.path([k.innerAnkle,k.outerAnkle],quiet,1.5,'4 4')+v.mark(k.innerAnkle,blue)+v.mark(k.outerAnkle,red)
  if(i===1)b+=v.path(k.crest,bronze,1.98)
  if(i===2)b+=v.path(k.calf,bronze,1.7,'4 4')
  if(i<2)b+=rule([x+553,635],[x+553,1197])
  b+=type(x,1170,['Step out at the hip, then turn in toward the knee.','Trace the shin below the shield.','The fibula ends lower than the tibia.'][i]!,22,quiet)
}
b+=footer('The two blue points mark the knee axis. The red shield wraps over the front, even in a rear view. The red shaft is the fibula.')
writePlate(out,'13 Knee to ankle','From the hip socket to the ankle fork',b)
