import {resolve} from 'node:path'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule} from '../direction/atlas.mts'
import {type V,close,spline} from '../../../src/construction/space'
import {constructDrawing,drawingStage,prepareDrawing} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {partStudy} from './studies'
import {panel} from './panel.mts'
type Hand={carpals:V[];knuckles:V[];tips:V[];wedge:V[];thumb:V[];joints:V[][]}
type Foot={ankle:V[];tripod:V[];medial:V[];lateral:V[];rays:V[][];transverse:V[];break:V[]}
const out=resolve(process.argv[3]||process.argv[2]||'out/figure')
let b=banner('14','Hands and feet','Start the thumb at the wrist. Let the fingers fan in arcs.',
  'Build the foot on three points before you place the toes.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
const names=['01   /   THE PALM','02   /   STAGGER THE JOINTS','03   /   CLOSE THE GRIP',
 '04   /   THE INNER ARCH','05   /   THREE CONTACTS','06   /   THE TOE LINE']
const captions=['Set a thumb wedge against the palm.','Bend each chain by a different amount.',
  'Fit all five pads against the handle.','Leave space under the inner edge.',
  'Balance the heel and both front pads.','Place the big toe on the inner side.']
for(const kind of ['hand','foot'] as const)for(let i=0;i<3;i++){
  const hand=kind==='hand',x=64+i*565,y=hand?216:741,id=i+(hand?0:3)
  const plan=partStudy(kind,i)
  const {document,report}=constructDrawing(plan)
  const {svg,warnings}=compileToSvg(document)
  if(warnings.length||report.warnings.length||report.counts.clipped)throw Error(JSON.stringify([id,warnings,report.warnings,report.counts]))
  const map=drawingStage(plan,hand?'hand-map':'foot-map')
  const ctl=prepareDrawing(map).board.report.controls[kind]!
  const v=panel(plan,svg,x,y+18,541,378,[255,318,263,314,329,308][id]!,undefined,.98)
  b+=small(x,y,names[id]!,hand?bronze:blue)+v.svg
  const {path,mark}=v
  if(hand){
     const h=ctl['hand-construction'] as Hand
     if(!i){
        b+=path(close(h.carpals),blue,2)+path(close(h.wedge),red,2.75)
        b+=path(h.thumb,red,2.58)+path(spline(h.knuckles),blue,3.15)
        for(const j of [0,1,2,3])b+=path([h.carpals[j>1?0:1]!,h.knuckles[j]!],blue,1.3,'5 5')
        for(const p of h.knuckles)b+=mark(p,blue)
        b+=mark(h.thumb[0]!,red,5.6)
     }else if(i===1){
        for(let k=0;k<4;k++)b+=path(spline(h.joints.map(q=>q[k]!)),k===0?red:blue,k===0?2.64:1.5,k===0?'':'5 4')
        for(const q of h.joints){
            b+=path(q,quiet,1.87)
            for(const [j,p] of q.entries())b+=mark(p,j?blue:red,j?3.93:5.1)
        }
     }else{
        for(const name of ['thumb','index','middle','ring','little']){
           const q=ctl[name+'-pad'] as {world:V}
           b+=mark(q.world,red,5.4)
        }
     }
  }else{
     const f=ctl['foot-construction'] as Foot
     if(!i){
        b+=path(f.lateral,blue,1.8,'4 6')+path(f.medial,red,2.75)+path(f.ankle,blue,3.2)
        for(const p of f.ankle)b+=mark(p,blue,4.8)
        for(const j of [0,1])b+=mark(f.tripod[j]!,red,5.9)
     }else if(i===1){
        b+=path(f.transverse,blue,1.9,'6 4')
        b+=path(close(f.tripod),red,3)
        for(const p of f.tripod)b+=mark(p,red,6.5)
     }else{
        b+=path(spline(f.break),blue,3.05)
        b+=path(spline(f.rays.map(q=>q.at(-1)!)),red,1.95,'6 4')
        for(const [k,q] of f.rays.entries())b+=path(q,k?blue:red,2.08)+mark(q[0]!,k?blue:red)
     }
  }
  b+=type(x,y+434,captions[id]!,23,quiet)
  if(i<2)b+=rule([x+553,y-9],[x+553,y+443])
}
b+=bar(64,691,1736)
b+=footer('The red dots inside the grip mark contact under the fingers. The triangle under the foot connects the three support points.')
writePlate(out,'14 Hands and feet','Drawing the hand in a grip and the foot under load',b)
