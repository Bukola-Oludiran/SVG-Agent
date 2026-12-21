import {figurePlans} from './poses'
import {join,resolve} from 'node:path'
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {constructDrawing} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
const root=resolve(process.argv[2]||'out/figure'),names=process.argv.slice(3)
mkdirSync(root,{recursive:true})
let count=0
for(const {id,plan} of figurePlans()){
   if(names.length&&!names.includes(id))continue
   const key=join(root,id),src=JSON.stringify(plan,null,2)+'\n'
   if(process.env.REUSE&&existsSync(key+'.svg')&&readFileSync(key+'.json','utf8')===src)continue
   const {report,document}=constructDrawing(plan)
   const {svg,warnings}=compileToSvg(document)
   if(warnings.length||report.warnings.length||report.counts.clipped||!report.counts.paths||
       /NaN|Infinity|<image|<filter|<script|foreignObject/.test(svg))throw Error(id+JSON.stringify([warnings,report.warnings,report.counts]))
   const seam=report.controls[plan.items[0]!.id]!['head-neck-seam'] as {hits:number,count:number}
   if(seam&&seam.hits!==seam.count)throw Error(id+' open neck '+seam.hits+'/'+seam.count)
   writeFileSync(key+'.json',src)
   writeFileSync(key+'.svg',svg)
   writeFileSync(key+'.report.json',JSON.stringify(report,null,2))
   console.log(++count,id,svg.length,report.counts.paths,seam?.hits)
}
