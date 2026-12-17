import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { drawing, splitDrawing } from '../../scripts/image-rig/surfaces.mjs'
import { render } from '../../scripts/image-rig/review.mjs'
import { compileMotion } from '../../scripts/image-rig/handoff.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'

const [job,folder,output]=process.argv.slice(2)
const read=(root,name)=>readFileSync(join(root,name))
const json=(root,name)=>JSON.parse(read(root,name))
const image=bytes=>'data:image/png;base64,'+bytes.toString('base64')
const asset=json(folder,'asset.json')
const m=json(job,'parts/m99/parts.json')
const rest=read(job,'parts/m99/rest.svg').toString()
const groups=splitDrawing(rest,m)
const trace=read(job,'traces/'+m.trace+'/static.svg')
if(m.source!==asset.source||sha256(trace)!==m.wholeGeometry)throw Error('Comparison requires the same source and trace')
const poses=[0,12,17,21,37]
const whole=image(render(trace.toString(),480).asPng())
const frames=dir=>json(folder,dir+'/manifest.json').frames.map(f=>image(read(folder,dir+'/'+f.file)))
const original=frames('movie')
const later=frames('later').map((url,f)=>url===original[f]?null:url)
const clock=compileMotion(json(folder,'original/motion.json'))
// Compare the unrepaired rigid parts without drawing the missing surfaces.
// Use the same five frames, camera, pivots and keyed offsets as the ident.
const segmented=poses.map(f=>{
  const pose=clock.sample(f/24)
  const value=(id,property)=>pose.find(s=>s.target===id&&s.property===property).value
  const rows=groups.map(({id,body})=>{
    const [x,y]=m.parts.find(p=>p.id===id).pivot
    const tr=attr=>({id,body:'<g transform="'+attr+'">'+body+'</g>'})
    if(id.endsWith('-antenna'))return tr('rotate('+value(id,'rotation')+' '+x+' '+y+')')
    if(id==='ember')return tr('translate('+value(id,'x')+' '+(-value(id,'y'))+') rotate('+value(id,'rotation')+' '+x+' '+y+')')
    if(f&&id.endsWith('-pupil'))return tr(f===37?'translate(64 0)':'translate(115 -53)')
    if(f&&id.endsWith('-lid'))return tr('translate(0 '+(f===21?64:f===37?6:-82)+')')
    if(f===17&&id==='flame')return tr('translate(633 510) scale(1 1.32) translate(-633 -510)')
    return {id,body}
  })
  return image(render(drawing(m.size,rows),480).asPng())
})
const html=readFileSync(new URL('review-ident.html',import.meta.url),'utf8')
writeFileSync(output,html.replace('/*frames*/',()=>JSON.stringify({original,later,poses,whole,segmented})),{flag:'wx'})
