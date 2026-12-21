/** Render both rows with the same four archived plans, pens and windows.
 * Only the earlier artwork is read from the reference directory. */
import {readFileSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {constructDrawing,type ConstructionPlan} from '../../../src/construction'
import {compileToSvg} from '../../../src/compile/resolve'
import {banner,footer,writePlate,bar,small,type,blue,quiet,bronze,rule} from '../direction/atlas.mts'
import {panel} from './panel.mts'
const ref=join(dirname(fileURLToPath(import.meta.url)),'reference')
const out=resolve(process.argv[3]||process.argv[2]||'out/figure')
const cases=[
 ['female-0-100','100°   /   FRONT','The chest fans into the arm.'],
 ['male-44-137','137°   /   TURN','The cap wraps over the joint.'],
 ['male-165-146','146°   /   BACK','The rear fold joins the upper arm.'],
 ['female-0-168','168°   /   HIGH','The raised side stretches.'],
] as const
let b=banner('11D','Where the arm meets the torso','Compare each pair vertically. Keep the same pose settings,',
 'camera, crop and pen. Look at the edge under the arm.').replace('A SONG FOR SIX    /    ORU','SVG AGENT    /    FIGURE DRAWING')
b+=small(64,219,'BEFORE     /     FIRST SHOULDER STUDY',bronze)
b+=small(64,722,'AFTER      /     MOVING SHOULDER AND TWO FOLDS',blue)
b+=bar(64,670,1736)
for(const [i,[id,heading,caption]] of cases.entries()){
   const x=64+i*424
   const read=(ext:string)=>readFileSync(join(ref,id+'.'+ext),'utf8')
   const plan:ConstructionPlan=JSON.parse(read('json'))
   const {document,report}=constructDrawing(plan)
   const {svg,warnings}=compileToSvg(document)
   assert.deepEqual([...report.warnings,...warnings],[])
   assert(plan.spot?.pass==='contour'&&plan.camera?.projection==='orthographic')
   const draw=(src:string,y:number)=>panel(plan,src,x,y,400,395,413).svg
   b+=draw(read('svg'),247)+draw(svg,748)
   b+=small(x,1182,heading,blue)+type(x,1212,caption,21,quiet)
   if(i<3)b+=rule([x+412,249],[x+412,641])+rule([x+412,751],[x+412,1213])
}
b+=footer('Watch for the change from a sharp corner to a continuous curve. The chest and back meet the upper arm at different depths.')
writePlate(out,'11D Where the arm meets the torso','Before and after, four matched pairs of raised arms',b)
