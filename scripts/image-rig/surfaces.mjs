import { z } from 'zod'
import { sha256 } from './release.mjs'
import { render } from './review.mjs'

const id=z.string().regex(/^[a-z][a-z0-9-]{0,47}$/)
const hex=z.string().regex(/^#[a-fA-F0-9]{6}$/)
const length=z.number().positive().finite()
const num=z.number().finite()
const box=z.tuple([num.int(),num.int(),length.int(),length.int()])
const point=z.tuple([num,num])
const curve=z.array(num).length(8)
const d=z.string().max(32000).regex(/^[Mm][MLHVCSQTAZmlhvcsqtaz\d,. +\-\s]*$/)
const paint=z.object({ d,fill:z.union([hex,z.literal('none')]),stroke:hex.optional(),width:length.optional() }).strict()
const base={ id,box }
const patch=z.discriminatedUnion('op',[
  z.object({...base,op:z.enum(['behind','front','replace']),target:id,paths:z.array(paint).min(1)}).strict(),
  z.object({...base,op:z.literal('eye'),white:id,pupil:id,lid:id,globe:d,open:curve,closed:curve,
    iris:point,radii:point,ink:hex,cream:hex,gold:hex,width:length}).strict(),
])
const sweep=z.object({
  id,kind:z.enum(['blink','turn','shift','remove','gaze']),targets:z.array(id).min(1),
  support:z.array(id).min(1), values:z.array(num).min(2).max(32),
  axis:point.optional(), pivot:point.optional(), color:hex.optional(), tolerance:num.min(0).max(255).default(12), lidLift:num.min(0).max(1).optional(),
  anchors:z.array(z.tuple([num.int(),num.int()])).default([]),
}).strict()
export const recipe=z.object({
  version:z.literal(1),geometry:z.string().regex(/^[a-f0-9]{64}$/),
  plate:z.object({hide:z.array(id).min(1),regions:z.array(z.object({
    id,box,color:hex,tolerance:num.min(0).max(255).default(12)
  }).strict()).min(1).max(64)}).strict().optional(),
  patches:z.array(patch).min(1).max(64),sweeps:z.array(sweep).min(1).max(32),
}).strict()

export function splitDrawing(svg,manifest) {
  if (sha256(svg)!==manifest.geometry) throw new Error('Wrong source drawing')
  // M99 serializes one top-level group per line boundary, in paint order.
  const groups=svg.slice(svg.indexOf('\n')+1,svg.lastIndexOf('\n')).split(/\n(?=<g id=")/)
  if (groups.length!==manifest.parts.length) throw new Error('Group count mismatch')
  return groups.map((markup,i)=>{
    const p=manifest.parts[i]
    const head='<g id="'+p.id+'">'
    if (!markup.startsWith(head) || !markup.endsWith('</g>') || sha256(markup.slice(head.length,-4))!==p.geometry)
      throw new Error('Invalid group '+p.id)
    return {id:p.id,body:markup.slice(head.length,-4)}
  })
}

export const wrap=(n,body)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+n+' '+n+
  '" width="'+n+'" height="'+n+'">\n'+body+'\n</svg>'
export function drawing(n,groups) {
  return wrap(n,groups.map(({id,body})=>'<g id="'+id+'">'+body+'</g>').join('\n'))
}
const paintPath=p=>'<path d="'+p.d+'" fill="'+p.fill+'"'+(p.stroke?
  ' stroke="'+p.stroke+'" stroke-width="'+(p.width??1)+'" stroke-linecap="round" stroke-linejoin="round"':'')+'/>'
const zig=c=>'M'+c.slice(0,2).join(' ')+' C'+c.slice(2).join(' ')

// The globe never deforms. The pupil and white share an aperture. A separate
// drawing takes over at full closure so clip antialiasing cannot expose a rim.
export function eyeParts(p,amount=0,gaze=[0,0]) {
  if (amount<0 || amount>1) throw new Error('Blink outside [0,1]')
  const [x,y,w,h]=p.box
  const line=p.open.map((v,i)=>v+(p.closed[i]-v)*amount)
  const edge=zig(line)
  const clip=p.id+'-inside', hole=p.id+'-opening'
  const gap=h*(1-amount)+Math.max(0,-gaze[1])*1.5
  const opening=edge+' C'+[line[4]+gap*0.6,line[5]+gap,line[2]-gap*0.6,line[3]+gap,line[0],line[1]].join(' ')+' Z'
  const lid=edge+' L'+(x+w)+' '+y+' H'+x+' Z'
  const closed=amount===1
  const defs='<defs><clipPath id="'+clip+'"><path d="'+p.globe+'"/></clipPath>'+
    '<clipPath id="'+hole+'"><path d="'+opening+'"/></clipPath></defs>'
  const iris='<ellipse cx="'+(p.iris[0]+gaze[0])+'" cy="'+(p.iris[1]+gaze[1])+
    '" rx="'+p.radii[0]+'" ry="'+p.radii[1]+'" fill="'+p.ink+'"/>'
  const inside=body=>'<g clip-path="url(#'+clip+')">'+body+'</g>'
  const exposed=body=>closed?inside(body):inside('<g clip-path="url(#'+hole+')">'+body+'</g>')
  const seam=paintPath({d:edge,fill:'none',stroke:p.ink,width:p.width})
  return [
    {id:p.white,body:defs+paintPath({d:p.globe,fill:p.gold})+exposed(paintPath({d:p.globe,fill:p.cream}))},
    {id:p.pupil,body:exposed(iris)},
    {id:p.lid,body:(closed?paintPath({d:p.globe,fill:p.gold}):inside(paintPath({d:lid,fill:p.gold})))+
      inside(seam)+paintPath({d:p.globe,fill:'none',stroke:p.ink,width:p.width})},
  ]
}

export function apply(groups,p,amount=0,gaze) {
  const replacements=p.op==='eye'?eyeParts(p,amount,gaze):null
  if (replacements) {
    const match=new Map(replacements.map(r=>[r.id,r]))
    if (match.size!==3 || groups.filter(g=>match.has(g.id)).length!==3) throw new Error('Expected three eye groups')
    // Keep a far lid behind the entire near eye, including its white.
    const next=groups.filter(g=>!match.has(g.id))
    next.splice(groups.findIndex(g=>g.id===p.white),0,...replacements)
    return next
  }
  if (!groups.some(g=>g.id===p.target)) throw new Error('Unknown patch target '+p.target)
  const ink=p.paths.map(paintPath).join('')
  return groups.map(g=>g.id!==p.target?g:{id:g.id,body:
    (p.op==='front'?g.body:'')+ink+(p.op==='behind'?g.body:'')})
}

export function restore(n,groups,history) {
  let result=groups
  for (const row of [...history].reverse()) {
    if (sha256(drawing(n,result))!==row.after) throw new Error('Refusing stale undo')
    result=result.map(g=>row.undo.find(previous=>previous.id===g.id)??g)
    const byId=new Map(result.map(g=>[g.id,g]))
    result=row.order.map(id=>byId.get(id))
    if (sha256(drawing(n,result))!==row.before) throw new Error('Damaged repair history')
  }
  return result
}

export function compareOutside(a,b,size,[x,y,w,h]) {
  let inside=0,outside=0
  for(let i=0;i<size*size;i++) {
    if (a.readUInt32LE(4*i)===b.readUInt32LE(4*i)) continue
    if (i%size<x || i%size>=x+w || Math.floor(i/size)<y || Math.floor(i/size)>=y+h) outside++
    else inside++
  }
  return {inside,outside}
}

export function prepare(src,manifest,plan) {
  const n=manifest.size
  if(plan.geometry!==manifest.geometry)throw new Error('Repair plan is for a different drawing')
  const original=splitDrawing(src,manifest)
  let groups=original,svg=src
  const history=[]
  const used=new Set(groups.map(g=>g.id))
  const eyes=new Set()
  for(const p of plan.patches) {
    const [x,y,w,h]=p.box
    if(x<0||y<0||x+w>n||y+h>n||used.has(p.id))throw new Error('Invalid bounds or duplicate ID '+p.id)
    used.add(p.id)
    if(p.op==='eye') {
      if (p.radii.some(r=>r<=0))throw new Error('Invalid pupil radius')
      for (const key of [p.white,p.pupil,p.lid]) {
        if (eyes.has(key))throw new Error('Duplicate eye ownership')
        eyes.add(key)
      }
      const order=[p.white,p.pupil,p.lid].map(id=>groups.findIndex(g=>g.id===id))
      if (!(order[0]<order[1]&&order[1]<order[2]))throw new Error('Invalid eye paint order')
    }
    const next=apply(groups,p)
    const changed=groups.filter(g=>!next.includes(g))
    const isolate=list=>render(drawing(n,list.filter(g=>changed.some(k=>k.id===g.id))),n).pixels
    const diff=compareOutside(isolate(groups),isolate(next),n,p.box)
    const updated=drawing(n,next)
    const composite=compareOutside(render(svg,n).pixels,render(updated,n).pixels,n,p.box)
    history.push({id:p.id,status:'inferred',box:p.box,before:sha256(svg),after:sha256(updated),
      order:groups.map(g=>g.id),undo:changed,...diff,composite,pass:!composite.outside&&!diff.outside&&diff.inside>0})
    groups=next;svg=updated
  }
  if(drawing(n,restore(n,groups,history))!==src)throw new Error('Undo did not restore original bytes')
  return {original,groups,history,svg}
}
