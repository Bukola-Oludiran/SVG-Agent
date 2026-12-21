import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {inkView} from './ink-view.mts'
import {type V,sample} from '../../../src/construction/space'
import {small,rule,bar,blue,bronze,red,banner,footer,writePlate,dotAt,line,callout} from './atlas.mts'
const src=resolve(process.argv[2]||'out/face-study'),out=resolve(process.argv[3]||src)
const ref=join(dirname(fileURLToPath(import.meta.url)),'reference/occiput')
const profile=process.argv[4]||'level-R90',turn=process.argv[5]||'grin-R74'
let b=banner('06','The skull and the jaw','Follow the lower rear quarter of the circle.',
 'The outline rises from its low point to meet the jaw.')
const hero=(x:number)=>inkView(src,profile,x,235,806,620,[0,0,-.047],563)
const a=hero(64),v=hero(930),{f,pt,e}=a,o=f.occiput
b+=small(64,219,'01   /   THE QUARTER TURN')+small(930,219,'02   /   CLEAN PROFILE   ·   90°')+a.svg+v.svg+rule([900,208],[900,855])
b+=line(sample(152,t=>pt(o.circle(t*4))), '#8da8aa',1.8,'none','8 7')
for(const t of [0,1])b+=rule(pt(o.circle(t)),pt(o.circle(t+2)),'#69888b',1.95,'8 7')
b+=line(sample(100,t=>pt(o.circle(t*o.limit))),red,4.2)+dotAt(pt(o.center),blue,5.9)
b+=callout(pt(e.bottom),319,579,'Ear base',blue,'end',22)
b+=callout(pt(o.bottom),260,756,'Low point',red,'end',22)
b+=callout(pt(o.join),396,804,'Skull meets jaw',red,'end',22)
b+=dotAt(pt(o.pole),red,5.5)+bar(64,878,1736)
const views:[string,string,string,V,number][]=[
 [ref,'h1','03   /   EARLIER EDGE',[0,-.21,-.187],1140],
 [src,profile,'04   /   NEW EDGE',[0,-.21,-.187],1140],
 [src,turn,'05   /   TURNED  '+Math.abs(inkView(src,turn,0,0,1,1,[0,0,0],1).az)+'°',[-.253,-.192,-.146],952]
]
for(const [i,[dir,id,title,center,z]] of views.entries()){
 const x=64+i*568
 const view=inkView(dir,id,x,950,536,245,center,z)
 b+=small(x,922,title,i?blue:bronze)+view.svg
}
const d=(e.bottom[1]-o.join[1])*100
 
b+=footer('In this profile the outline meets the jaw '+d.toFixed(1)+'% of a head height below the ear base. The jaw joint is higher, in front of the ear canal.')
writePlate(out,'06 The skull and the jaw','Oru • the rear quarter of the skull and the jaw',b)
