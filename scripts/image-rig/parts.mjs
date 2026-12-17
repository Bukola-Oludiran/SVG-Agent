import { partIssues } from './diagnostics.mjs'
import { join, resolve, dirname } from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'
import { z } from 'zod'
import { read, publish, partsInput } from './jobs.mjs'
import { version, sha256 } from './release.mjs'
import { decode } from './png.mjs'
import { render, references, check } from './review.mjs'
import { compile, getLayers, traceContours, simplifyClosed, readPlan } from './geometry.mjs'
import { planSchema, separate, near, rgb } from './masks.mjs'

function bounds(row,src) {
  let left=src.width,top=src.height,right=-1,bottom=-1
  for (let i=0;i<row.bits.length;i++) if (row.bits[i]) {
    const x=i%src.width,y=Math.floor(i/src.width)
    left=Math.min(left,x); top=Math.min(top,y)
    right=Math.max(right,x); bottom=Math.max(bottom,y)
  }
  if (right<0) throw new Error('Empty mask '+row.id)
  return [left,top,right-left+1,bottom-top+1]
}

function tracePart(row,index,src,owner,backend) {
  const [x,y,w,h]=bounds(row,src)
  // Transparent guard pixels keep edge contours closed. Register all polygons
  // back in source coordinates before fitting them in the common viewBox.
  const width=w+4,height=h+4,data=Buffer.alloc(width*height*4)
  const mask=new Uint8Array(width*height)
  const under=row.underpaint && rgb(row.underpaint)
  const solid=row.solid && rgb(row.solid)
  const palette=row.palette?.map(rgb)
  let visible=0,covered=0
  for (let j=0;j<h;j++) for (let i=0;i<w;i++) {
    const k=(j+y)*src.width+x+i,local=(j+2)*width+i+2
    if (!row.bits[k]) continue
    const behind=owner[k]!==index
    if (behind) covered++
    else visible++
    const fill=solid??(behind && !row.custom ? under : null)
    if (behind && !fill && !row.custom) continue
    const pixels=row.custom??src.data
    const a=fill ? 255 : pixels[k*4+3]
    if (a<128) continue
    mask[local]=1
    const p=local*4
    for (let c=0;c<3;c++) data[p+c]=fill ? fill[c] : Math.min(255,Math.round(pixels[k*4+c]*255/a))
    if (palette && !fill) {
      let best=Infinity, chosen
      for (const c of palette) {
        const d=(data[p]-c[0])**2+(data[p+1]-c[1])**2+(data[p+2]-c[2])**2
        if (d<best) { best=d; chosen=c }
      }
      data.set(chosen,p)
    }
    data[p+3]=255
  }
  if (!visible) throw new Error('Fully occluded part '+row.id)
  const { layers }=getLayers({width,height,data},backend,row.minRegionPx)
  if (!layers.length) throw new Error('Empty trace for '+row.id+' (reduce minRegionPx)')
  for (const layer of layers) for (const loop of layer.contours) for (const p of loop) {
    p.x+=x-2; p.y+=y-2
  }
  const {svg,paths,warnings}=compile(layers,src,row.id)
  if (warnings.length) throw new Error(warnings.join(', '))
  const body=svg.slice(svg.indexOf('>')+1,svg.lastIndexOf('</svg>')).trim()
    .replace(' id="'+row.id+'"','')
  const d=traceContours(mask,width,height).map(loop=>{
    const pts=simplifyClosed(loop,0.6)
    return 'M'+(pts.length>=3?pts:loop).map(p=>(p.x+x-2)+','+(p.y+y-2)).join('L')+'Z'
  }).join('')
  if (!d) throw new Error('No visible paint in '+row.id)
  const maskSvg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+src.width+' '+src.height+
    '"><path fill="white" fill-rule="evenodd" d="'+d+'"/></svg>'
  const size=Math.max(src.width,src.height)
  const offset=[(size-src.width)/2,(size-src.height)/2]
  const part={id:row.id,parent:row.parent,order:index,box:[x,y,w,h],offset,pivot:row.pivot,
    movement:row.movement,protect:row.protect,confidence:row.confidence,review:row.review,
    over:row.over,mask:'masks/'+row.id+'.svg',inputHash:row.fileHash,underpaint:row.underpaint,
    solid:row.solid,minRegionPx:row.minRegionPx,visible,covered,paths,geometry:sha256(body)}
  return {part,body,maskSvg,d}
}

const wrap=(size,content)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+size+' '+size+
  '" width="'+size+'" height="'+size+'">\n'+content+'\n</svg>'
function group({part,body},action={}) {
  let transform=''
  if (action.op==='hide') return ''
  if (action.op==='turn') {
    const [x,y]=part.pivot.map((n,i)=>n+part.offset[i])
    transform=' transform="rotate('+action.degrees+' '+x+' '+y+')"'
  }
  if (action.op==='tint') body=body.replace(/fill="(#[0-9a-f]{6})"/gi,(text,hex)=>
    near(rgb(hex),0,rgb(action.from),action.tolerance)?'fill="'+action.to+'"':text)
  return '<g id="'+part.id+'"'+transform+'>'+body+'</g>'
}

function verify(action,items,base,size,rest) {
  const index=items.findIndex(i=>i.part.id===action.id)
  const item=items[index], altered=group(item,action)
  const svg=wrap(size,base.map((g,i)=>i===index?altered:g).join('\n'))
  const pixels=render(svg,size).pixels
  const union=render(wrap(size,base[index]+altered.replace('id="','id="after-')),size).pixels
  let changed=0, outside=0
  for (let p=0;p<pixels.length;p+=4) {
    if (pixels.readUInt32LE(p)===rest.readUInt32LE(p)) continue
    changed++
    if (!union[p+3]) outside++
  }
  let probe
  if (action.probe) {
    const [x,y]=action.probe.map((v,i)=>Math.floor(v+item.part.offset[i]))
    const p=(y*size+x)*4
    probe=near(pixels,p,rgb(action.expected),12) && pixels[p+3]===255
  }
  return { ...action,changed,outside,probePass:probe,pass:changed>0 && outside===0 && probe!==false }
}

export function parts(key,flags) {
  const backend=z.enum(['vtracer','reference']).parse(flags.backend??'vtracer')
  const job=partsInput(key,flags.run,flags.trace)
  const { width,height,sha256:hash }=job.accepted.source
  const planFile=resolve(flags.plan)
  const plan=planSchema.parse(JSON.parse(read(planFile,2*1024*1024)))
  if (plan.source!==hash) throw new Error('Plan belongs to another source')
  const inspection=readPlan(job.report.plan,width,height,hash)
  const protectedIds=new Set(inspection.parts.map(p=>p.id))
  for (const part of plan.parts) for (const id of part.protect)
    if (!protectedIds.has(id)) throw new Error('Unknown protected trace region '+id)
  const src={width,height,data:decode(job.bytes,width,height)}
  const { rows,owner,overlaps,gaps }=separate(plan,src,dirname(planFile))
  const items=rows.map((row,index)=>tracePart(row,index,src,owner,backend))
  for (const approval of plan.approvals) {
    const item=items.find(i=>i.part.id===approval.id)
    if (!item || item.part.geometry!==approval.geometry) throw new Error('Stale part approval: '+approval.id)
    item.part.review='approved'
  }
  const size=Math.max(width,height), base=items.map(i=>group(i))
  const assembled=wrap(size,base.join('\n'))
  const rest=render(assembled,size)
  const pixels=rest.pixels
  const tests=plan.checks.map(action=>verify(action,items,base,size,pixels))
  const refs=references(src,inspection)
  function evaluate(svg) {
    const at256=render(svg,256).pixels
    return refs.map(ref=>check(ref,ref.size===256?at256:render(svg,ref.size).pixels,at256))
  }
  const whole=evaluate(job.whole), segmented=evaluate(assembled)
  const pending=items.filter(i=>i.part.review!=='approved').map(i=>i.part.id)
  const pass=!pending.length && tests.every(t=>t.pass) && segmented.every(s=>s.pass)
  const [dx,dy]=items[0].part.offset
  const report={schema:1,version,key,run:flags.run,backend,source:hash,width,height,size,
    wholeGeometry:sha256(job.whole),geometry:sha256(assembled),
    toViewBox:[1,0,0,1,dx,dy],toSource:[1,0,0,1,-dx,-dy],trace:flags.trace,
    parts:items.map(i=>i.part),overlaps,gaps,pending,tests,whole,segmented,pass,
    interventions:plan.log,correctionSeconds:plan.log.reduce((sum,item)=>sum+item.seconds,0),edits:plan.edits}
  const masks=items.map(({part,d},i)=>'<path id="'+part.id+'" fill="hsl('+Math.round(i*137.51%360)+',65%,60%)" fill-rule="evenodd" d="'+d+'"/>')
  const overlay=wrap(size,'<g transform="translate('+dx+' '+dy+')">'+masks.join('')+'</g>')
  const cells=items.filter(i=>items.length===1 || i.part.id!=='background')
  const columns=Math.ceil(Math.sqrt(cells.length)), spacing=size/columns
  const exploded=wrap(size,cells.map((item,i)=>{
    const [x,y,w,h]=item.part.box
    const scale=spacing*0.78/Math.max(w,h)
    return '<g transform="translate('+((i%columns+.5)*spacing)+' '+((Math.floor(i/columns)+.5)*spacing)+') scale('+scale+') translate('+(-x-w/2-dx)+' '+(-y-h/2-dy)+')">'+group(item)+'</g>'
  }).join(''))
  const template=readFileSync(new URL('./parts.html',import.meta.url),'utf8')
  const alternatives=plan.checks.map(test=>group(items.find(i=>i.part.id===test.id),test))
  const payload=JSON.stringify({ report, alternatives, original:job.bytes.toString('base64'), whole:job.whole,
    groups:base,masks,exploded }).replaceAll('<','\\u003c')
  job.start()
  const save=(name,value)=>publish(join(job.path,name),typeof value==='string'?Buffer.from(value):value)
  mkdirSync(join(job.path,'masks'),{mode:0o700})
  for (const item of items) save(item.part.mask,item.maskSvg)
  save('plan.json',plan)
  save('parts.json',report)
  save('ownership.svg',overlay)
  save('exploded.svg',exploded)
  save('rest.png',rest.asPng())
  save('rest.svg',assembled)
  save('review.html',template.replace('/*PAYLOAD*/',()=>payload))
  return {path:job.path,pass,count:items.length,pending,tests,issues:partIssues(report),next:pass?'review-rest-pose':'inspect-parts'}
}
