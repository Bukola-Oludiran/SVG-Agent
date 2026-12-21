/** Plate 05. The earlier profile and 36° turn are saved ink from
 * the same character before the nose-to-chin correction. */
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {type V,mix} from '../../../src/construction/space'
import {inkView,type InkView} from './ink-view.mts'
import {type,small,bar,rule,blue,bronze,ink,quiet,red,book,banner,footer,writePlate,dotAt} from './atlas.mts'
const src=resolve(process.argv[2]||'out/face-study'),out=resolve(process.argv[3]||src)
const ref=join(dirname(fileURLToPath(import.meta.url)),'reference/jaw')
const n=process.argv[4]
const pose=n?'h'+(Number(n)+15):'level-R90'
const turn=n?'h'+n:'36'
const word=(d:number)=>Math.abs(d)<.00005?'on the guide':(Math.abs(d)*100).toFixed(2)+'% '+(d>0?'ahead':'behind')
const points=(v:InkView)=>{
 const {f,m}=v
 return [f.point(0,f.tip),m.lip(.5,true,m.crest(true)),m.lip(.5,false,m.crest(false)),f.motor.seat] as [V,V,V,V]
}
function marks(v:InkView){
 const {pt}=v,[a,u,l,b]=points(v)
 return rule(pt(mix(a,b,-.125)),pt(mix(a,b,1.08)),red,2.6,'12 7')
   +[a,u,l,b].map((p,i)=>dotAt(pt(p),i===1||i===2?blue:red,6.45)).join('')
}
let b=banner('05','The nose and chin','The red line runs from the nose tip to the base of the chin.',
 'The two blue marks show the forward points of the lips.')
for(const now of [false,true]){
 const x=now?934:64
 const v=inkView(now?src:ref,now?pose:'profile',x,241,798,458,[0,-.313,.125],931)
 const {f}=v
 const [,u,l]=points(v)
 const gap=(p:V)=>p[2]-f.diagonal(p[1])
 b+=small(x,217,now?'02   /   FITTED TO THE LINE':'01   /   EARLIER PROFILE',now?blue:bronze)+v.svg+marks(v)
 b+=type(x,736,'Upper lip '+word(gap(u))+'     ·     Lower lip '+word(gap(l)),23,quiet)
}
b+=bar(64,772,1736)+rule([899,200],[899,741])
const turns:[string,string,boolean,string][]=[[ref,'turn',false,'Earlier turn'],[src,turn,true,'Carry the line into 3D'],[src,turn,false,'Final contour']]
for(const [i,[dir,name,show,title]] of turns.entries()){
 const x=64+i*568
 const v=inkView(dir,name,x,818,538,349,[0,-.28,.028],578)
 b+=v.svg+small(x,814,'0'+(3+i)+'   /   36°',i===0?bronze:blue)
 if(show)b+=marks(v)
 b+=type(x,1208,title,30,ink,400,book)
}
b+=footer('Offsets are percentages of head height. The jaw turns forward at the chin and recedes under the lower lip.')
writePlate(out,'05 The nose and chin','Oru • the nose-to-chin line in profile and at 36°',b)
