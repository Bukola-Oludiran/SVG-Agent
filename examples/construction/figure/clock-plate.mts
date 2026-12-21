import {resolve,join} from 'node:path'
import {readFileSync} from 'node:fs'
import {figurePose,axilla,constructionSchema,camera,type ConstructionPlan} from '../../../src/construction'
import {sample,close,type P,type V} from '../../../src/construction/space'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,rule,line,callout} from '../direction/atlas.mts'
import {panel} from './panel.mts'

const dir=resolve(process.argv[2]||'out/key'),out=resolve(process.argv[3]||dir)
const src=(name:string)=>readFileSync(join(dir,name),'utf8')
const study=JSON.parse(src('figure.json')) as ConstructionPlan
const s=constructionSchema.parse(study).items[0]!
if(s.type!=='figure')throw Error('Expected a figure.')
const pose=figurePose(s),left=pose.limbs.left
const a=axilla(pose,'left'),q=left.cap!
const cam=camera(study.camera)
const plan=JSON.parse(src('ink.json')) as ConstructionPlan
const focus=(id:string,x:number,y:number,w:number,h:number,c:P,z:number,alpha=1)=>
    panel(id==='figure'?study:plan,src(id+'.svg'),x,y,w,h,z,cam.atDepth(c,cam.view.distance),alpha)
let b=banner('15','The clock key','Oru reaches for the key as Pip flies past.',
   'Keep the pose from the first marks to the last fold.')
b+=small(64,218,'01   /   SET THE SOCKET',bronze)+small(491,218,'02   /   JOIN THE ARM',blue)
const v=focus('figure',64,241,402,353,[-.018,-.032],774,.79)
const w=focus('figure',491,241,402,353,[-.018,-.032],774,.94)
const blade=close([q.acromion,q.inner,q.spine,q.blade,q.pocket])
b+=v.svg+w.svg
b+=line(blade.map(v.at),blue,2.09,'#176e7d21','',true)
b+=v.path([q.blade,q.pocket,q.shoulder,left.arm.joint],blue,2.73)
b+=v.path([q.medial,q.acromion],red,3.75)
b+=v.path([q.acromion,q.shoulder],red,1.79,'5 4')
for(const p of [q.medial,q.acromion])b+=v.mark(p,red,5.41)
for(const p of [q.blade,q.shoulder])b+=v.mark(p,blue,5.41)
const sweep=(fn:(t:number)=>V,c:string,size=2.03,dash='')=>w.path(sample(24,fn),c,size,dash)
const sheet=[...sample(24,t=>a.sheet(t,0)),...sample(24,t=>a.sheet(1-t,1))]
b+=line(sheet.map(w.at),red,1.97,'#b6402b23','',true)
for(const k of [.28,.54,.81])b+=sweep(t=>a.sheet(t,k),red,1.43,'5 5')
b+=sweep(t=>a.edge(.109+.891*t,false),blue,2.82,'5 5')+sweep(t=>a.edge(t),red,2.93)
b+=w.mark(a.pec,red,5.6)+w.mark(a.lat,blue,5.6)
b+=callout(w.at(a.pit),772,553,'Fold',blue)
b+=type(64,628,'The outer collarbone lifts.',22,quiet)
b+=type(491,628,'The chest fans up to the arm.',22,quiet)
b+=rule([478,202],[478,649])+bar(64,671,893)
b+=small(64,715,'03   /   FIT THE SLEEVE',bronze)
const coat=focus('flat',64,736,829,424,[.003,.007],961)
b+=coat.svg
b+=type(64,1198,'The gusset fills the space between the two folds.',23,quiet)
b+=rule([913,202],[913,1213])
b+=small(936,218,'04   /   THE COMPLETE REACH',blue)
const all=focus('ink',936,237,800,966,[0,0],511)
b+=all.svg
b+=footer('Both eyes follow the key. The shoulder, elbow and wrist stay in place through all four drawing steps.')
writePlate(out,'15 The clock key','The clock key, from shoulder construction to the finished sleeve and reach',b)
