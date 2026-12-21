/** Reopen every construction in a workbook with the local engine.
 * Check exact paths first. Report any difference at thumbnail size.
 * Do not rewrite the user's drawings or the historical comparisons. */
import {readFileSync,writeFileSync,readdirSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {constructDrawing} from '../../../../src/construction'
import {compileToSvg} from '../../../../src/compile/resolve'

const base=resolve(process.argv[2]??'out/drawing-notebook','Drawings')
const dest=resolve(process.argv[3]??'out/notebook-reopen')
mkdirSync(dest,{recursive:true})
const list=readdirSync(base,{recursive:true,encoding:'utf8'}).filter(f=>f.endsWith('.json')).sort()
if(!list.length)throw Error('No drawings to reopen')
const data:Record<string,unknown>[]=[]
const pixels=(svg:string)=>new Resvg(svg,{fitTo:{mode:'width',value:640}}).render().pixels
const digest=(s:string)=>createHash('sha256').update(s).digest('hex')
for(const [i,f] of list.entries()){
 const name=f.slice(0,-5)
 try{
  const source=readFileSync(join(base,f),'utf8')
  const prior=readFileSync(join(base,name+'.svg'),'utf8')
  const {document,report}=constructDrawing(JSON.parse(source))
  const {svg,warnings}=compileToSvg(document)
  if(!report.counts.paths||/<(?:image|filter|script)|NaN|Infinity/.test(svg))throw Error('Invalid drawing')
  let changed=0,maximum=0,difference=0
  if(svg!==prior){
    const before=pixels(prior),after=pixels(svg)
    if(before.length!==after.length)throw Error('Different dimensions')
    for(let k=0;k<before.length;k+=4){
      let distance=0
      for(let j=0;j<4;j++)distance=Math.max(distance,Math.abs(before[k+j]!-after[k+j]!))
      if(distance>0)changed++
      maximum=Math.max(maximum,distance)
      difference+=distance
    }
    writeFileSync(join(dest,'drawing-'+i+'.svg'),svg)
    console.log('Changed',i,name,changed,maximum,difference)
  }
  data.push({name,plan:digest(source),saved:digest(prior),reopened:digest(svg),paths:report.counts.paths,changed,maximum,difference,
    clipped:report.counts.clipped,warnings:[...warnings,...report.warnings]})
 }catch(e){
    console.log('Error',i,name,String(e).slice(0,149))
    data.push({name,error:String(e)})
 }
 if((i+1)%10===0||i===list.length-1){
   console.log(i+1,'of',list.length,'checked')
   writeFileSync(join(dest,'reopened.json'),JSON.stringify(data,null,2)+'\n')
 }
}
const exact=data.filter(q=>!q.error&&q.saved===q.reopened).length
const pixel=data.filter(q=>!q.error&&!q.changed).length
console.log(exact,'exact SVG,',pixel,'exact thumbnail,',list.length,'total')
if(data.some(v=>v.error||v.changed))process.exitCode=1
