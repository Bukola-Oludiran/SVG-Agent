/** An objective camera test. Measure equal yaw steps on a fixed sheet
 * under fixed illumination. This test finds jumps, not artistic merit. */
import {Resvg} from '@resvg/resvg-js'
import {writeFileSync} from 'node:fs'
import {stage} from '../../../src/construction/life/model.ts'
import {tools} from '../../../src/construction/life/ink.ts'
import {renderHead} from '../../../src/construction/life/head.ts'
import {study} from './performance.mts'

const [actor,quality,dest]=process.argv.slice(2)
if((actor!=='oru'&&actor!=='ama')||(quality!=='standard'&&quality!=='detailed')||!dest)
  throw Error('Use orbit.mts oru|ama standard|detailed result.json')
function compare(a:Uint8Array,b:Uint8Array){
  let sum=0
  for(let i=0;i<a.length;i++)sum+=Math.abs(a[i]!-b[i]!)
  return sum/(a.length*.75)
}
const steps:number[]=[],size=400
let last:Uint8Array|undefined,first:Uint8Array|undefined,error=Infinity
for(let d=0;d<=360;d++){
  const v=stage(study(actor,d,'color',quality))
  const h=renderHead(tools(v)),[x,y]=h.seat.center
  const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="400" height="440" viewBox="${x-90} ${y-99} 180 198" stroke-linecap="round" stroke-linejoin="round">${h.art}</svg>`
  if(!h.hasNeck||!h.triangles||/NaN|Infinity|undefined|<image|<filter/.test(svg))throw Error('Invalid drawing at '+d)
  const png=new Resvg(svg,{font:{loadSystemFonts:false},background:'#fffcf7'}).render()
  if(png.width!==size||png.height!==440)throw Error('Missing exposure')
  const data=png.pixels
  if(!first)first=data
  if(last)steps.push(compare(last,data))
  if(d===360)error=compare(first,data)
  if(d%60===0)console.log(actor,quality,d)
  last=data
}
const ratios=steps.map((x,i)=>x*2/(steps[(i+359)%360]!+steps[(i+1)%360]!))
const peak=Math.max(...ratios)
const report={actor,quality,unit:'Mean absolute RGB change out of 255 for each 1 degree step on 400 × 440 paper',
  startAngle:0,step:1,elevation:6,wrapError:error,peak,peakStep:ratios.indexOf(peak),steps,ratios}
writeFileSync(dest,JSON.stringify(report,null,2)+'\n',{flag:'wx'})
console.log({actor,quality,error,peak,step:report.peakStep})
if(error!==0||!Number.isFinite(peak)||peak>1.65)throw Error('Inspect camera data')
