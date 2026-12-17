import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { bindInput, publish, read } from './jobs.mjs'
import { sha256, version } from './release.mjs'
import { drawing, wrap } from './surfaces.mjs'
import { buildShot, inspectSvg, compileMotion } from './handoff.mjs'
import { render } from './review.mjs'

const id=z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9.-]{0,95}$/)
const pos=z.tuple([z.number().finite(),z.number().finite()])
const node=z.lazy(()=>z.union([
  id,
  z.object({id,children:z.array(node).min(1)}).strict(),
  z.object({id,parts:z.array(id).min(1),drawings:z.array(z.object({
    id,svg:z.string().min(1).optional()
  }).strict()).min(1).max(128)}).strict(),
]))
const schema=z.object({
  version:z.literal(1),geometry:z.string().regex(/^[a-f0-9]{64}$/),brief:z.string().min(1),
  shot:z.object({width:z.number().int().positive(),height:z.number().int().positive()}).passthrough(),
  motionUnits:z.enum(['screen','document']).optional(),
  tree:z.array(node).min(1),motion:z.object({tracks:z.array(z.object({target:id}).passthrough())}).passthrough(),
  exposures:z.object({layers:z.array(z.object({id}).passthrough())}).passthrough().optional(),
  pins:z.array(z.object({target:id,base:id,point:pos}).strict()).max(64).default([]),
}).strict()

export function assemble(groups,size,recipe) {
  const plan=schema.parse(recipe)
  const rest=drawing(size,groups)
  if(size!==plan.shot.width||size!==plan.shot.height||size>4096||sha256(rest)!==plan.geometry)
    throw Error('Mismatched registration or repair geometry')
  const original=new Map(groups.map(g=>[g.id,g.body]))
  const order=[],banks=[]
  const offsets=new Set(plan.motion.tracks.filter(t=>['x','y'].includes(t.property)).map(t=>t.target))
  const units=id=>plan.motionUnits==='document'&&offsets.has(id)?' data-motion-units="document"':''
  const group=(id,body,opacity='')=>'<g id="'+id+'"'+units(id)+opacity+'>'+body+'</g>'
  function part(id) {
    if(!original.has(id))throw Error('Unknown source part '+id)
    order.push(id)
    return group(id,original.get(id))
  }
  function build(node) {
    if(typeof node==='string')return part(node)
    if(node.children)return group(node.id,node.children.map(build).join('\n'))
    const layer=plan.exposures?.layers.find(l=>l.id===node.id)
    if(!layer||JSON.stringify(layer.drawings)!==JSON.stringify(node.drawings.map(d=>d.id)))
      throw Error('Missing or mismatched drawing bank '+node.id)
    banks.push(node.id)
    const parts=node.parts.map(part).join('\n')
    return group(node.id,node.drawings.map(({id,svg},i)=>{
      if((i===0)!==(svg===undefined))throw Error('First drawing must use the repaired groups')
      if(svg!==undefined)inspectSvg(wrap(size,svg))
      return group(id,svg??parts,' opacity="'+Number(i===0)+'"')
    }).join('\n'))
  }
  const art=wrap(size,plan.tree.map(build).join('\n'))
  if(JSON.stringify(order)!==JSON.stringify(groups.map(g=>g.id)))throw Error('Changed paint order or part ownership')
  if(banks.length!==(plan.exposures?.layers.length??0))throw Error('Unexpected exposure layer')
  const {byId,bindings}=inspectSvg(art)
  for(const name of byId.keys())if(/expression/i.test(name))throw Error('Unsupported player ID '+name)
  const film=buildShot(art,plan.motion,plan.shot,plan.exposures)
  const {fps,frames}=plan.shot
  const points={},pairs=[]
  const clock=compileMotion(film.projects.study.motion)
  const moving=new Set([...clock.tracks,...film.projects.study.motion.presets].map(t=>t.target))
  const seen=new Set()
  for(const {target,base,point:[x,y]} of plan.pins){
    if(seen.has(target)||target===base||x<0||x>=size||y<0||y>=size)throw Error('Invalid pin '+target)
    seen.add(target)
    for(const name of [target,base]){
      const item=bindings.find(b=>b.id===name)
      if(!item||item.rest.some(Boolean))throw Error('Missing or transformed pin '+name)
      for(let el=byId.get(name).parentNode;el?.getAttribute;el=el.parentNode)
        if(moving.has(el.getAttribute('id')))throw Error('Moving pin parent')
    }
    if(moving.has(base))throw Error('Moving base')
    if(film.projects.study.motion.presets.some(t=>t.target===target))throw Error('Use explicit tracks on pins')
    for(const track of clock.tracks.filter(t=>t.target===target)){
      const p=track.pivot
      if(!['rotation','scaleX','scaleY'].includes(track.property)||p?.kind!=='point'||
        p.space!=='document'||p.x!==x||p.y!==y)throw Error('Track disagrees with pin '+target)
    }
    const a=target+'-pin',b=target+'-socket'
    points[a]={target,local:[x,y]}
    points[b]={target:base,local:[x,y]}
    pairs.push([a,b])
  }
  const events=pairs.length?{version:1,points,events:Array.from({length:Math.min(frames,256)},(_,i)=>{
    const f=Math.round(i*(frames-1)/Math.max(1,Math.min(frames,256)-1))
    return {id:'pose-'+f,time:f/fps,pairs}
  })}:undefined
  if(!render(rest,size).pixels.equals(render(film.projects.study.asset.source,size).pixels))
    throw Error('Binding changed the rest drawing')
  return {art,plan,events,banks,order}
}

export function bind(key,flags) {
  const job=bindInput(key,flags.run,flags.repair)
  const input=JSON.parse(read(resolve(flags.plan),8*1024*1024))
  if(input.geometry!==job.report.repaired)throw Error('Stale binding plan')
  const {art,plan,events,banks,order}=assemble(job.groups,job.report.size,input)
  const asset={version,key,run:flags.run,source:job.report.source,repair:flags.repair,
    geometry:plan.geometry,art:sha256(art),order,banks,pins:plan.pins,status:'study'}
  job.start()
  const folder=join(job.path,'source')
  mkdirSync(folder,{mode:0o700})
  publish(join(job.path,'brief.md'),Buffer.from(plan.brief+'\n'))
  publish(join(job.path,'asset.json'),asset)
  publish(join(job.path,'binding.json'),plan)
  publish(join(folder,'art.svg'),Buffer.from(art))
  for(const [file,value] of Object.entries({shot:plan.shot,motion:plan.motion,exposures:plan.exposures,events}))
    if(value)publish(join(folder,file+'.json'),value)
  return {path:job.path,art:asset.art,banks,next:'build-and-review-shot'}
}
