import {exposures} from './angles.mts'
import {constructDrawing,drawingStage,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {writeFileSync,readFileSync,mkdirSync,existsSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {Resvg} from '@resvg/resvg-js'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]||'out/face-study')
mkdirSync(out,{recursive:true})
const cache=new Map<string,string>()
// The earlier plate is a signed drawing. Only its copy marked 'locked'
// is evaluated again. This isolates changes in the drawing engine.
const ref=join(dirname(fileURLToPath(import.meta.url)),'reference')
for(const ext of ['svg','json'])writeFileSync(join(out,'before.'+ext),readFileSync(join(ref,'before.'+ext)))
const oldPlan=JSON.parse(readFileSync(join(ref,'before.json'),'utf8')) as ConstructionPlan
const scene=JSON.parse(readFileSync(join(ref,'../second-hand.json'),'utf8')) as ConstructionPlan
const actions=['clean','silhouette','finish'] as const
for(const {id,plan} of [{id:'locked',plan:oldPlan},...exposures(),...actions.map(id=>({
    id,plan:id==='finish'?scene:drawingStage(scene,id)
}))]){
   const src=JSON.stringify(plan,null,2)+'\n'
   const file=join(out,id)
   const reuse=cache.get(src)
   const exists=existsSync(file+'.svg')&&existsSync(file+'.json')&&readFileSync(file+'.json','utf8')===src
   // Only opt into reuse during a layout-only edit. A changed renderer
   // must produce fresh drawings even when the input plans are identical.
   if(!exists||!process.argv.includes('--reuse')){
     let svg:string
     if(reuse)svg=readFileSync(reuse+'.svg','utf8')
     else {
       const {document,report}=constructDrawing(plan)
       const result=compileToSvg(document)
       if(report.counts.clipped||result.warnings.length||report.warnings.length||!report.counts.paths)
         throw Error(id+' '+JSON.stringify([report.counts,report.warnings,result.warnings]))
       svg=result.svg
     }
     if(/<image|<filter|foreignObject|<script|NaN|Infinity/.test(svg))throw Error(id)
     writeFileSync(file+'.json',src)
     writeFileSync(file+'.svg',svg)
     console.log(id,svg.length,createHash('sha256').update(svg).digest('hex').slice(0,12))
   }
   if(process.argv.includes('--png')){
     const png=new Resvg(readFileSync(file+'.svg','utf8'),{fitTo:{mode:'width',value:1425},font:{loadSystemFonts:false}}).render().asPng()
     writeFileSync(file+'.png',png)
   }
   cache.set(src,file)
}
