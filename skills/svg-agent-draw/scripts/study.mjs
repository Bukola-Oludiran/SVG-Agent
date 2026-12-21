// Render a real construction plan. Keep the pose fixed while changing the
// camera. Measure the 3D segment before comparing the two projections.
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {projectTurns,projectionScript} from './projection.mjs'
const [folder,source,actor,...extra]=process.argv.slice(2)
if(!folder||folder==='--help'||extra.length){
  console.log('draw.sh study NEW_FOLDER [plan.json [actor-id]]  |  draw.sh study --check')
  process.exit(folder==='--help'?0:2)
}
const base=process.env.SVG_AGENT_DIR
const from=name=>import(pathToFileURL(join(base,'src',name+'.ts')).href)
const {example,expandRecipe,constructionSchema,camera}=await from('construction/index')
const {lengthenLens,diagnoseProjection,describeProjection}=await from('construction/alignment')
const {constructionCommand}=await from('tools/construction-cli')
const minus=(a,b)=>a.map((v,i)=>v-b[i])
const norm=v=>Math.hypot(...v)
const dot=(a,b)=>a.reduce((n,x,i)=>n+x*b[i],0)
const approx=(a,b,t=1e-7)=>Math.abs(a-b)<=t
function measure(cam,start,end,size){
  const line=minus(end,start),length=norm(line)
  if(length<1e-9)return null
  const a=cam.project(start),b=cam.project(end)
  const across=Math.hypot(dot(line,cam.right),dot(line,cam.up))
  const depth=dot(line,cam.toward)
  const projectedPixels=norm(minus(b.p,a.p))*size/2
  assert(approx(Math.hypot(across,depth),length,1e-6*Math.max(1,length)),'Camera basis does not preserve length')
  return {length,across,depth,orientationFraction:across/length,projectedPixels,
    startDepth:a.depth,endDepth:b.depth,endToStartScale:cam.ortho?1:cam.curved?null:a.depth/b.depth}
}
if(folder==='--check'){
 const primary=camera({target:[0,0,0],projection:'perspective',distance:8,azimuth:0,elevation:0,roll:0,fov:38})
 const longer=camera(lengthenLens(primary.view,2))
 const parallel=camera({...primary.view,projection:'orthographic',span:9})
 const a=[0,0,0],b=[3,0,4]
 assert(approx(measure(primary,a,[1,0,0],900).orientationFraction,1))
 assert(approx(measure(primary,a,[0,0,1],900).orientationFraction,0))
 assert(approx(measure(primary,a,b,900).orientationFraction,.6))
 assert(approx(measure(longer,a,b,900).length,5))
 assert(approx(measure(parallel,a,b,900).projectedPixels,300))
 assert(approx(measure(primary,a,[3,0,0],900).projectedPixels,measure(longer,a,[3,0,0],900).projectedPixels))
 assert(approx(measure(primary,a,b,900).endToStartScale,2))
 assert(approx(measure(longer,a,b,900).endToStartScale,4/3))
 assert(approx(measure(parallel,a,b,900).endToStartScale,1))
 const tilted=camera({...primary.view,roll:35,azimuth:-26,elevation:12})
 assert(approx(measure(tilted,a,tilted.toward,900).orientationFraction,0))
 assert(approx(measure(tilted,a,tilted.right,900).orientationFraction,1))
 assert.equal(measure(primary,a,a,900),null)
 const [near,far,ortho]=projectTurns(camera,lengthenLens)
 assert.equal(near[0][3],100)
 assert.equal(near[60][2],50)
 assert.equal(near[60][3],54.545)
 assert(far[60][4]<near[60][4])
 assert.equal(ortho[60][3],50)
 assert.equal(ortho[60][4],1)
 assert.equal(near[85][5],2)
 assert(near[85][3]>0)
 assert.equal(near[90][3],0)
 console.log('Passed 12 geometry checks and 273 cylinder views. Inspect visible overlap and contact in the drawing.')
 process.exit(0)
}
const out=resolve(folder)
if(existsSync(out))throw Error('Choose a new output folder.')
const input=source?JSON.parse(readFileSync(source,'utf8')):structuredClone(example('thrust').plan)
if(!source)input.camera.fov=44 // Leave room for the rear foot in both views.
const plan=expandRecipe(input),valid=constructionSchema.parse(plan)
if(valid.sheet)throw Error('Select one camera first. Export the single view with construct draw PLAN.json --sheet single --out NEW_FOLDER and use its plan.json.')
if(actor&&!valid.items.some(x=>x.id===actor))throw Error('Actor ID missing from this plan.')
const items=valid.items.filter(x=>!actor||actor===x.id)
const figure=items.some(x=>x.type==='figure')
const head=items.some(x=>x.type==='head')
const hand=items.some(x=>x.type==='hand'),foot=items.some(x=>x.type==='foot')
mkdirSync(out,{recursive:true})
function save(file,object){writeFileSync(join(out,file),JSON.stringify(object,null,2)+'\n')}
save('source-plan.json',input)
const primary=camera(valid.camera)
const views=[],review=[],omitted=[]
async function render(id,title,inspect,flags={}){
  const folder=join(out,id)
  try{await constructionCommand(['draw',join(out,'source-plan.json')],{...flags,out:folder})}
  catch(e){
    if(!flags.step||!e.message.startsWith('No visible paths.'))throw e
    omitted.push({id,title,reason:'No visible paths for this pass.'})
    return null
  }
  const report=JSON.parse(readFileSync(join(folder,'report.json'),'utf8'))
  const warnings=[...report.warnings,...report.compileWarnings]
  for(const note of report.evidence??[])if(note.state==='review'&&note.method==='cone')warnings.push(note.finding+' '+note.next)
  const checks=report.checks??[]
  views.push({id,title,inspect,warnings,checks,camera:report.camera})
  return report
}
const original=await render('original','Authored drawing','Compare the final drawing to this view at the size of the shot. Preserve the intended camera and pose.')
const step=(id,title,check)=>render(id,title,check,{step:id})
if(figure){
  await step('sweep','Gesture and support','Read the main force from the support to the leading mass. Locate the weight transfer.')
  await step('blocks','Major forms','Turn the head box, rib cage and pelvis. Check their axes and the sockets between them.')
  await step('depth','Foreshortening','Trace the near and far ends of each section. Confirm the hidden length and overlap at the joint.')
}else if(head){
  await step('head-block','Head frame','Locate the crown, temple and centerline in one frame.')
  await step('feature-map','Feature volumes','Turn the skull, nose, eyelids, jaw and mouth together. Use the head command for all face studies.')
}else if(hand||foot){
  if(hand)await step('hand-map','Hand construction','Check the palm arch, thumb wedge and individual fingers.')
  if(foot)await step('foot-map','Foot construction','Check the heel, both forefoot pads and the support.')
}
await step('through','Draw through the form','Follow hidden contours. Check the axis, cross sections, connections and supports.')
await step('contour','Contour and line weight','Compare the silhouette, overlaps and interior lines in the same view.')
await step('silhouette','Silhouette','Read the form and the negative spaces at thumbnail size.')
await step('shadow','Shadow grouping','Check the light direction, planes and cast shadows against the forms.')
let info,trial,reason
if((figure||head)&&Object.values(original.controls).some(c=>c.alignment)){
  info=diagnoseProjection(original,valid.size,2,actor)
  review.push(describeProjection(info))
  save('alignment.json',info)
}
if(primary.ortho)reason='Parallel projection preserves magnification. The turn still shortens the apparent length. Check both ends and the overlap.'
else if(primary.curved)reason='Curved projection changes local scale. Inspect the visible curve. The fixed-plane lens comparison applies to perspective views.'
else{
  try{trial=camera(lengthenLens(primary.view,2))}catch(e){reason=e.message}
}
const alternate=trial?await render('longer','Twice the camera distance','The target plane stays the same size. Compare overlap, relative scale and visible contact.',{longer:'2'}):null
const pairs=[]
function addPair(id,key,start,end,required=false){
 const row=original.controls[id],a=row?.[start]?.world,b=row?.[end]?.world
 if(!a||!b){
   if(required)throw Error('Missing landmarks for '+id+' '+key)
   return
 }
 const now=measure(primary,a,b,valid.size)
 if(!now)return
 const span=norm(minus(row[end].page,row[start].page))*valid.size/2
 assert(approx(now.projectedPixels,span,.01),'Unexpected original projection for '+key)
 let test=null
 if(alternate){
   const other=alternate.controls[id]
   const a2=other?.[start]?.world,b2=other?.[end]?.world
   if(!a2||!b2||norm(minus(a,a2))>1e-6||norm(minus(b,b2))>1e-6)throw Error('Pose changed between cameras for '+id+' '+key)
   test=measure(trial,a2,b2,valid.size)
   assert(approx(now.length,test.length,2e-6)&&approx(now.orientationFraction,test.orientationFraction,2e-6))
   const px=norm(minus(other[end].page,other[start].page))*valid.size/2
   assert(approx(test.projectedPixels,px,.01),'Unexpected camera projection for '+key)
 }
 pairs.push({id,key,start,end,world:[a,b],original:now,comparison:test})
}
for(const o of items){
 if(o.type==='figure')for(const side of ['left','right']){
   for(const [key,a,b] of [['upper arm','Shoulder','Elbow'],['forearm','Elbow','Wrist'],['thigh','Hip','Knee'],['shin','Knee','Ankle'],['foot','Heel','Ball']])addPair(o.id,side+' '+key,side+a,side+b)
   addPair(o.id,side+' hand',side+'Wrist',side+'-arm-hand-middle-3')
 }
 if(o.type==='head'||o.type==='figure'){
   const base=o.type==='figure'?'head-':''
   for(const [key,a,b] of [['eyes','left-eye','right-eye'],['mouth','mouth-left','mouth-right'],['jaw','right-hinge','chin-front'],['profile','nose-tip','chin']])addPair(o.id,key,base+a,base+b)
 }
 if(o.type==='hand')for(const finger of ['index','middle','ring','little','thumb'])addPair(o.id,finger,finger+'-0',finger+'-'+(finger==='thumb'?2:3))
 if(o.type==='foot'){
   addPair(o.id,'inside edge','heel','first-pad')
   addPair(o.id,'outside edge','heel','fifth-pad')
   addPair(o.id,'forefoot width','first-pad','fifth-pad')
 }
 const stations=Object.keys(original.controls[o.id]??{}).filter(k=>/^station-\d+$/.test(k)).sort((a,b)=>Number(a.slice(8))-Number(b.slice(8)))
 if(stations.length){
   addPair(o.id,'long axis',stations[0],stations.at(-1))
   for(const key of stations){
     addPair(o.id,key+' height',key+'-bottom',key+'-top')
     addPair(o.id,key+' depth',key+'-far',key+'-near')
   }
 }
}
if(reason&&!info)review.unshift(reason)
for(const item of omitted)review.push(item.title+' · '+item.reason)
if(!pairs.length)review.unshift('No matching segment endpoints were found. Check the section planes, vanishing directions and overlap visually.')
save('observations.json',{size:valid.size,views,omitted,reason,pairs})
writeFileSync(join(out,'projection.txt'),review.join('\n\n')+'\n')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const grid=views.map(({id,title,inspect,warnings})=>'<figure><a href="'+id+'/out.svg"><img src="'+id+'/out.png" alt="'+title+'"></a><figcaption><strong>'+title+'</strong> · <a href="'+id+'/report.json">Report</a><p>'+inspect+'</p>'+(warnings.length?'<p class="warn">'+warnings.map(esc).join(' · ')+'</p>':'')+'</figcaption></figure>').join('')
const numbers=pairs.map(t=>'<tr><td>'+esc(t.id)+' · '+t.key+'</td><td>'+t.original.length.toFixed(3)+'</td><td>'+(100*t.original.orientationFraction).toFixed(1)+'%</td><td>'+t.original.projectedPixels.toFixed(1)+'</td><td>'+(t.comparison?t.comparison.projectedPixels.toFixed(1):'—')+'</td></tr>').join('')
const tab=numbers?'<h2>Foreshortening</h2><p>The fraction shows how much model length remains after removing the component along the camera axis. An axis parallel to the viewing axis has zero transverse length. The pixel columns include the selected projection. The table measures endpoints even if a surface hides them.</p><div><table><tr><th>Segment</th><th>Model length</th><th>Transverse fraction</th><th>Shot px</th><th>Long lens px</th></tr>'+numbers+'</table></div>':''
const lesson='<section id="turn" aria-label="Foreshortening exercise"></section><script>'+projectionScript(camera,lengthenLens)+'attachProjection(document.getElementById("turn"))</script>'
writeFileSync(join(out,'index.html'),'<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>SVG-Agent drawing study</title><style>body{background:#f9f7f0;color:#222239;max-width:1340px;margin:4% auto;padding:0 4%;font:16px/1.5 system-ui}h1,h2{font:42px Georgia}main{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(330px,100%),1fr));gap:24px}figure{margin:0}img{width:100%;display:block}figcaption{padding:11px 0}p{margin:7px 0 15px;max-width:76ch}a{color:#14438c}pre{white-space:pre-wrap}div{overflow-x:auto}table{width:100%;font-variant-numeric:tabular-nums;text-align:right;border-collapse:collapse}td,th{padding:9px 14px;border-bottom:1px solid #d6d4c8}th:first-child,td:first-child{text-align:left}.warn{color:#a33425}</style><h1>Drawing study</h1><p>Compare the same subject through each construction pass. Open the images to inspect the native SVG. Confirm any correction against the finished frame.</p><p><a href="source-plan.json">Source</a> · <a href="observations.json">Measurements and warnings</a> · <a href="projection.txt">Projection notes</a> · <a href="#turn">Turn one solid</a></p><main>'+grid+'</main>'+lesson+tab+'<h2>Camera notes</h2><pre>'+esc(review.join('\n\n'))+'</pre></html>')
console.log('Inspect '+join(out,'index.html')+' and compare with the final artwork.')
