/** Draw one rig in five passes and verify the connections in each.
 * Example: node --import tsx examples/construction/figure/clock.mts out/key
 */
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import assert from 'node:assert/strict'
import {Resvg} from '@resvg/resvg-js'
import {example,studyHead,drawingStage,constructDrawing,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {dist,type V} from '../../../src/construction/space'
const out=resolve(process.argv[2]||'out/key')
mkdirSync(out,{recursive:true})
const original=example('key-flight').plan
const h=studyHead(original,{actor:'oru'}).items[0]!
assert(h.type==='head'&&h.lookAt)
const model=structuredClone(original.items.find(a=>a.id==='oru')!)
assert(model.type==='figure')
delete model.shoes
delete model.belt
delete model.facings
delete model.tunic
model.garment='study'
model.face={...model.face,hair:'none',lookAt:h.lookAt}
const study:ConstructionPlan={camera:original.camera,items:[model],size:original.size,
  layers:['ink'],paper:original.paper,weight:.454,ink:original.ink,spot:original.spot}
const flat={...original,layers:['values','ink'] as ConstructionPlan['layers'],spot:undefined}
let reference:Record<string,unknown>|undefined
for(const [name,p] of Object.entries({ink:original,flat,figure:study,build:drawingStage(study,'figure-map'),
    shoulder:drawingStage(study,'shoulder-map')})){
  const {document,report:r}=constructDrawing(p)
  const {svg,warnings}=compileToSvg(document)
  assert.deepEqual([...warnings,...r.warnings],[])
  assert(!r.counts.clipped&&r.counts.paths&&!/NaN|Infinity|foreignObject|<image|<script|<filter/.test(svg))
  const controls=r.controls.oru!
  if(!reference)reference=controls
  for(const id of ['skull','leftWrist','leftShoulder','left-arm-axilla','left-arm-hand-index-3','leftAcromion','leftBlade','leftElbow']){
     const a=controls[id] as {world:V},b=reference[id] as {world:V}
     assert(dist(a.world,b.world)<1e-9,'Joint moved on '+name+' / '+id)
  }
  if(p===original||p===flat){
     assert(r.checks.length===2&&r.checks.every(q=>q.within))
     assert(r.gaps?.length===4&&r.gaps.every(q=>q.within))
     for(const side of ['left','right']){
       assert((controls['head-'+side+'-gaze'] as {error:number}).error<.0001)
       assert(controls[side+'-arm-gusset'])
     }
  }
  const file=join(out,name)
  writeFileSync(file+'.json',JSON.stringify(p,null,2)+'\n')
  writeFileSync(file+'.report.json',JSON.stringify(r,null,2)+'\n')
  writeFileSync(file+'.svg',svg)
  writeFileSync(file+'.png',new Resvg(svg,{fitTo:{mode:'width',value:2860},font:{loadSystemFonts:false}}).render().asPng())
  console.log(name,r.counts,r.gaps?.map(g=>g.percent))
}
