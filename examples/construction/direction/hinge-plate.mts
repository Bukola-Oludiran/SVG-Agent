import {resolve} from 'node:path'
import {readFileSync} from 'node:fs'
import {inkView} from './ink-view.mts'
import {banner,bar,small,type,line,blue,red,quiet,bronze,rule,footer,writePlate,dotAt,callout} from './atlas.mts'
import {type V,rad,sample} from '../../../src/construction/space'
import {constructionSchema,jawModel,type Jaw} from '../../../src/construction'

const dir=resolve(process.argv[2]||'out/face-study'),out=resolve(process.argv[3]||dir)
let b=banner('07','Opening the jaw','Hold the upper teeth and the ear canal in place.',
 'Carry the lower teeth, jaw angle and chin together.')
let rest:Jaw|undefined
for(const [i,id] of ['base-R90','eye-speak-R90','laugh-R90'].entries()){
    const x=64+i*565
    const v=inkView(dir,id,x,237,541,437,[0,-.269,.126],696)
    const {f,pt}=v
    const s=constructionSchema.parse(JSON.parse(readFileSync(resolve(dir,id+'.json'),'utf8'))).items[0]!
    if(s.type!=='head')throw Error('Expected a volume portrait.')
    const j=jawModel(f,s)
    if(!rest)rest=j
    const q=j.right
    const trace=(ps:V[],c:string,w:number,dash='')=>line(ps.map(pt),c,w,'none',dash)
    const name=['AT REST','SPEAK','LAUGH'][i]!
    b+=small(x,218,'0'+(i+1)+'   /   '+name,bronze)+v.svg
    if(i)b+=trace(rest.right.lowerRun,'#89777b',1.82,'6 5')
    b+=trace(q.temple,blue,2.55)+trace(sample(36,q.socket),blue,2.13)
    b+=trace(q.lowerRun,red,3.47)+trace(q.topRun,red,1.7)
    b+=trace(sample(36,q.head),red,2.11)
    for(const [high,c] of [[true,blue],[false,red]] as const){
       const row=high?f.core.upper:f.core.lower
       const arc=(t:number)=>sample(32,u=>row.at(.5*u,t))
       b+=trace([...arc(0),...arc(1).reverse(),arc(0)[0]!],c,2.2)
    }
    for(const pos of [q.gonion,q.chin,q.condyle,j.lower])b+=dotAt(pt(pos),red,5.17)
    for(const pos of [q.canal,j.upper])b+=dotAt(pt(pos),blue,5.34)
    if(i===0)b+=callout(pt(q.canal),x+68,416,'Canal',blue)
    b+=type(x,715,(f.motor.angle/rad).toFixed(1)+'° turn',23,quiet)
    b+=type(x+183,715,(f.motor.glide*100).toFixed(1)+'% forward glide',23,quiet)
    if(i<2)b+=rule([x+553,204],[x+553,729])
}
b+=bar(64,755,1736)
for(const [i,id] of ['36-plain','36-speak','36-laugh'].entries()){
    const x=64+i*565
    const v=inkView(dir,id,x,837,541,365,[0,-.252,.125],517)
    b+=small(x,802,['04   /   CLOSE THE LIPS','05   /   SHOW BOTH ARCS','06   /   LOWER THE CHIN'][i]!)+v.svg
    if(i<2)b+=rule([x+553,786],[x+553,1207])
}
b+=footer('The broken line shows the jaw at rest. The blue socket stays ahead of the canal. Glide is a percentage of closed head height.')
writePlate(out,'07 Opening the jaw','Oru at three opening angles, in profile and at 36 degrees',b)
