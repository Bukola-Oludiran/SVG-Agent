/** Save every example as an editable JSON plan and a raster of the
 * actual SVG-Agent study. Finish this pass before building studio.mts. */
import {writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {compileToSvg} from '../../src/compile/resolve.ts'
import {forceLessons,constructDrawing,exercise} from '../../src/construction/index.ts'
const root=resolve(process.argv[2]!)
mkdirSync(root,{recursive:true})
const chosen=new Set(process.argv.slice(3))
for(const l of forceLessons){
  if(chosen.size&&!chosen.has(l.id))continue
  const folder=resolve(root,l.id)
  if(existsSync(folder))throw Error('Choose an unused folder for '+l.id)
  const plan=exercise(l)
  const {document,report}=constructDrawing(plan)
  const {svg,warnings}=compileToSvg(document)
  if(!report.counts.paths||warnings.length||/<image|<text|<script|NaN|Infinity/.test(svg))throw Error(l.id+' rendered incorrectly')
  const bitmap=(width:number)=>new Resvg(svg,{fitTo:{mode:'width',value:width},font:{loadSystemFonts:false}}).render().asPng()
  mkdirSync(folder,{recursive:true})
  writeFileSync(resolve(folder,'study.svg'),svg)
  writeFileSync(resolve(folder,'study.png'),bitmap(720))
  writeFileSync(resolve(folder,'plan.json'),JSON.stringify(plan,null,2)+'\n')
  console.log(l.id,report.counts.paths,JSON.stringify(report.warnings??[]).slice(0,235))
}
