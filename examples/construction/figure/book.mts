/** Assemble a local index. Reproject all original arm plans with the
 * current engine. The reference pictures are earlier SVG Agent ink. */
import {build} from 'esbuild'
import {draftFor} from './instrument'
import {readFileSync,writeFileSync,readdirSync,existsSync} from 'node:fs'
import {dirname,resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {constructDrawing,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
const dir=dirname(fileURLToPath(import.meta.url))
const out=resolve(process.argv[2]||'out/lab')
const read=(s:string)=>readFileSync(join(dir,s),'utf8')
const studies=readdirSync(join(out,'Studies')).filter(a=>a.endsWith('.png')).sort().map(a=>a.slice(0,-4))
const editable=readdirSync(join(out,'Editable')).filter(a=>existsSync(join(out,'Editable',a,'plan.json'))).sort()
const examples=[
  ['Front','female-0-18','Resting arm','Locate the collarbone. Follow it out from the notch at the neck. The shoulder cap turns down over the arm.'],
  ['Front','female-0-72','Just below level','Find the narrow gap below the upper arm. A short curve connects it to the outer edge of the ribs.'],
  ['Front','female-0-100','Across the chest','Follow the line of the chest into the upper arm. The arm lifts the front fold with it.'],
  ['Front','female-0-137','A diagonal reach','Follow the inside edge of the arm down to the ribs. The chest stretches across the corner as the shoulder rises.'],
  ['Front','female-0-168','All the way up','Compare the raised side with the resting side. The gap at the neck narrows and the armpit moves up.'],
  ['Turn','male-44-137','Around the shoulder','Trace the cap over the ball of the shoulder. Find where its lower edge meets the biceps.'],
  ['Turn','female-57-147--12','From below','Look up between the two sides of the armpit. The near fold overlaps the far one.'],
  ['Turn','male-112-162','Past the side view','Find the far edge of the arm as it crosses the back. The back fold leads up to the underside of the arm.'],
  ['Back','male-165-16','Blade at rest','Find the two inner borders of the shoulder blades. Compare their distance from the spine.'],
  ['Back','male-165-90','At shoulder height','Follow the back fold up and out from the ribs. Compare the slope on both sides of the neck.'],
  ['Back','male-165-146','From the back','Find the lower tip of the shoulder blade. It turns out toward the raised arm. The back fold reaches up under the triceps.'],
  ['Back','male-165-170','Reaching overhead','Compare the two lengths from the waist to the armpit. The raised side has a long, almost continuous outline.'],
] as const
const cases=examples.map(([view,id,title,note])=>{
  const plan=read('reference/'+id+'.json')
  const p=JSON.parse(plan) as ConstructionPlan
  const before=read('reference/'+id+'.svg')
  const {document,report}=constructDrawing(p)
  const {svg:after,warnings}=compileToSvg(document)
  const arm=p.items[0]!
  assert(arm.type==='figure' && arm.leftArm?.spread!==undefined && p.camera?.projection==='orthographic')
  assert.deepEqual([...warnings,...report.warnings],[])
  assert.notEqual(before,after)
  for(const s of [before,after]){
    assert(!/<(?:image|script|foreignObject|filter)\b|(?:onload|href)=|NaN|Infinity/i.test(s))
    assert(s.includes('viewBox="0 0 1950 1950"'))
  }
  const {page:[x,y]}=report.controls.model!['left-arm-axilla'] as {page:[number,number]}
  const d=draftFor(p,'left')
  assert(d.elevation===arm.leftArm.spread)
  const joint=report.controls.model!.leftShoulder as {page:[number,number]}
  const pin=d.arm[0]!
  assert(Math.abs(500+500*joint.page[0]-pin[0])<.001&&Math.abs(500-500*joint.page[1]-pin[1])<.001)
  // The guide uses a 1,000 unit page. Preserve the view and physical pen
  // widths of the original 1,950 unit plan when drawing the overlay.
  const markings=(s:string)=>s.replace(/stroke-width="([\d.]+)"/g,(_,w)=>'stroke-width="'+(Number(w)*1.6).toFixed(3)+'"')
     .replace(/ r="([\d.]+)"/g,(_,r)=>' r="'+(Number(r)*1.37).toFixed(3)+'"')
  const bones=markings(d.ghost+d.shoulder),folds=markings(d.folds)
  assert(!/NaN|Infinity|undefined/.test(bones+folds))
  console.log(id,arm.leftArm.spread,after.length)
  return {view,id,title,note,plan,before,after,bones,folds,angle:arm.leftArm.spread,lens:p.camera.azimuth,
    form:arm.physique?.template,cx:Math.round(975*(1+x)),cy:Math.round(975*(1-y)-55)}
})
const client=await build({entryPoints:[join(dir,'book.ts')],bundle:true,write:false,format:'iife',target:'es2022',minify:true})
const data=JSON.stringify({cases,studies,editable}).replaceAll('<','\\u003c')
const html=read('book.html').replace('/*STYLE*/',()=>read('book.css'))
  .replace('/*DATA*/',()=>data).replace('/*CLIENT*/',()=>client.outputFiles[0]!.text)
writeFileSync(join(out,'Start Here.html'),html)
console.log(cases.length,'poses',studies.length,'plates',editable.length,'editable projects',Buffer.byteLength(html),'bytes')
