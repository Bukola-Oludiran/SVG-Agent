import {resolve} from 'node:path'
import {figureView,type Study,type View} from './figure-view.mts'
import {banner,footer,writePlate,bar,small,type,blue,red,quiet,bronze,callout,line,dotAt,rule} from '../direction/atlas.mts'
import {type V,sample,mix,lerp} from '../../../src/construction/space'
const dir=resolve(process.argv[2]||'out/figure'),out=resolve(process.argv[3]||dir)
const pale='#75959e'
function cross(view:View,study:Study,t:number){
 const {n,cam}=study
 const a=(cam.view.azimuth* Math.PI/180)
 const curve=(w:number)=>line(sample(38,u=>view.at(n.at(t,a+w+(u-.5)*Math.PI))),pale,w?1.35:1.8,'none',w?'6 6':'')
 return curve(Math.PI)+curve(0)
}
let b=banner('08','The head on the neck','Find the joint under the skull. Leave room under the jaw.',
 'Follow the side muscles down to the breastbone and collarbones.')
const side=figureView(dir,'side'),listen=figureView(dir,'listening'),rear=figureView(dir,'nape')
const a=side.window(64,244,537,570,side.head([0,-.36,-.023]),309)
const c=listen.window(626,244,548,570,listen.head([-.021,-.361,.012]),280)
const r=rear.window(1199,244,537,570,rear.head([.005,-.361,.026]),259)
b+=small(64,219,'01   /   THE SEAT OF THE SKULL')+small(626,219,'02   /   TURN THE HEAD')+small(1199,219,'03   /   FROM BEHIND')
b+=a.svg+c.svg+r.svg
for(const t of [.281,.551,.733])b+=cross(a,side,t)
b+=a.path([side.n.occiput,side.n.pivot,side.n.right.mastoid],pale,2.1)
b+=a.path([side.n.pivot,side.n.c7],blue,2.4,'7 6')
b+=a.path([side.n.notch,side.n.c7],pale,2.1)
b+=a.curve(t=>side.n.right.scm(t),red,3.3)
b+=a.curve(t=>side.n.right.scm(t*.53,true),red,2.4)
b+=callout(a.at(side.n.pivot),136,448,'Pivot',blue,'end',21)
b+=callout(a.at(side.n.right.mastoid),162,543,'Mastoid',red,'end',21)
b+=callout(a.at(side.n.c7),123,642,'C7',blue,'end',21)
b+=callout(a.at(side.n.notch),467,709,'Notch',blue,'start',21)
for(const s of [listen.n.left,listen.n.right]){
 const near=s.sign<0
 b+=c.curve(t=>s.scm(t),red,near?3.6:2.5,near?'':'5 6')
 b+=c.curve(t=>s.scm(t*.55,true),red,near?2.9:2.5,near?'':'5 6')
 b+=c.curve(t=>s.collar(t),blue,3.5)
 for(const p of [s.sternum,s.clavicle,s.mastoid])b+=c.mark(p,red,5)
}
b+=c.mark(listen.n.notch,blue,4.4)+c.mark(listen.n.pivot,blue,5)
const {n}=rear
b+=r.curve(t=>n.rearAxis(lerp(.18,.85,t)),pale,1.9,'6 5')
const wing=(s:typeof n.left)=>{
 const k=rear.pose.limbs[s.sign===1?'left':'right'].cap!
 const tail=mix(n.c7,rear.j.thoracic!,.726)
 const ba:V[]=[...sample(60,t=>s.slope(t)),k.spine,tail,n.c7]
 let out=`<g opacity=".21">${line(ba.map(r.at),blue,1,blue,'',true)}</g>`
 out+=r.curve(t=>s.slope(t),blue,3.3)+r.path([s.acromion,k.spine,tail],blue,2.3)
 out+=r.path([k.spine,k.inner,s.acromion],pale,1.9)
 out+=r.curve(t=>s.scm(lerp(.436,1,t)),red,2.3,'5 6')
 out+=r.mark(s.mastoid,red,4.9)+r.mark(s.acromion,blue,4.9)
 return out
}
b+=wing(n.left)+wing(n.right)+dotAt(r.at(n.occiput),blue,5.3)+r.mark(n.c7,blue)
b+=callout(r.at(n.occiput),1647,535,'Nape',blue,'start',21)
b+=rule([613,204],[613,851])+rule([1187,204],[1187,851])
b+=type(64,850,'The jaw turns on a separate hinge.',22,quiet)
b+=type(626,850,'Each muscle divides near the base of the neck.',22,quiet)
b+=type(1199,850,'The trapezius fans out to the shoulders.',22,quiet)
b+=bar(64,879,1736)
for(const [i,id] of ['chin-down','chin-up','turned','rear-raise'].entries()){
 const m=figureView(dir,id),x=64+424*i
 const focus:V=i===3?[.021,-.465,.01]:i===0?[0,-.189,-.013]:[0,-.283,-.009]
 const lower=m.window(x,940,400,264,m.head(focus),i===3?140:i===0?152:160)
 b+=small(x,921,['04   /   BOW','05   /   LIFT','06   /   TURN','07   /   REACH'][i]!,bronze)+lower.svg
}
b+=footer('The mastoid lies behind the ear. C7 marks the lower neck at the back. The notch sits between the collarbones.')
writePlate(out,'08 The head on the neck','Oru • connecting the skull to the shoulders',b)
