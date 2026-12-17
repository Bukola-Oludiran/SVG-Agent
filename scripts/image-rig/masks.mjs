import { z } from 'zod'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { read } from './jobs.mjs'
import { decode, inspectPng, maxBytes } from './png.mjs'
import { sha256 } from './release.mjs'

const id = z.string().regex(/^[a-z][a-z0-9-]{0,47}$/)
const color = z.string().regex(/^#[0-9a-fA-F]{6}$/)
const px = z.number().int().nonnegative()
const point = z.tuple([px,px])
const box = z.tuple([px,px,px.positive(),px.positive()])
const png = z.string().regex(/^[a-z0-9][a-z0-9_-]*\.png$/)
const mask = z.union([
  z.object({ full: z.literal(true) }).strict(),
  z.object({ polygon: z.array(point).min(3).max(4096) }).strict(),
  z.object({ path: z.string().max(65536).regex(/^[Mm][MLHVCSQTAZmlhvcsqtaz\d,. +\-\s]*[Zz]$/) }).strict(),
  z.object({ alpha: png }).strict(),
  z.object({ cutout: png }).strict(),
  z.object({ seed: point, box, tolerance: px.max(255) }).strict(),
])
const part = z.object({
  id, mask, parent: id.nullable().default(null), pivot: point, over: z.array(id).default([]),
  movement: z.enum(['fixed','shift','turn','swap','tint','deform']).default('fixed'),
  review: z.enum(['pending','approved']).default('pending'),
  protect: z.array(id).default([]), minRegionPx: px.max(65536).default(36),
  palette: z.array(color).min(1).max(32).optional(), underpaint: color.optional(), solid: color.optional(),
  key: z.object({ color, tolerance: px.max(255), edgeOnly:z.boolean().default(false) }).strict().optional(),
}).strict()
const edit = z.discriminatedUnion('op',[
  z.object({ op:z.literal('split'), id, piece:id, mask, pivot:point }).strict(),
  z.object({ op:z.literal('merge'), id, from:id }).strict(),
  z.object({ op:z.literal('reorder'), id, before:id }).strict(),
])
export const planSchema = z.object({
  source: z.string().regex(/^[0-9a-f]{64}$/),
  parts: z.array(part).min(1).max(64),
  edits: z.array(edit).max(128).default([]),
  checks: z.array(z.discriminatedUnion('op',[
    z.object({id,op:z.literal('hide'),probe:point.optional(),expected:color.optional()}).strict(),
    z.object({id,op:z.literal('turn'),degrees:z.number().min(-180).max(180)}).strict(),
    z.object({id,op:z.literal('tint'),from:color,to:color,tolerance:px.max(255)}).strict(),
  ])).max(16).default([]),
  approvals: z.array(z.object({id,geometry:z.string().regex(/^[0-9a-f]{64}$/)}).strict()).max(64).default([]),
  log: z.array(z.object({note:z.string().min(1).max(500),seconds:px}).strict()).default([]),
}).strict()
export const rgb = hex => hex.slice(1).match(/../g).map(c=>parseInt(c,16))
export function near(data, p, target, tolerance) {
  return Math.max(Math.abs(data[p]-target[0]), Math.abs(data[p+1]-target[1]),
    Math.abs(data[p+2]-target[2])) <= tolerance
}

function assertPoint([x,y], src, end=0) {
  if (x >= src.width+end || y >= src.height+end) throw new Error('Coordinate outside source')
}

// Propose one connected patch, never every occurrence of the sampled color.
function propose({ seed:[sx,sy], box:[l,t,w,h], tolerance }, {width,height,data}) {
  if (l+w>width || t+h>height || sx<l || sx>=l+w || sy<t || sy>=t+h)
    throw new Error('Invalid seed bounds')
  const start = sy*width+sx, target = data.subarray(start*4,start*4+3)
  const queue = new Uint32Array(w*h), bits = new Uint8Array(width*height)
  let head=0, tail=0, touches=false
  function visit(i) {
    if (bits[i] || data[i*4+3]<128 || !near(data,i*4,target,tolerance)) return
    queue[tail++] = i
    bits[i]=1
  }
  visit(start)
  while (head<tail) {
    const i=queue[head++], x=i%width, y=Math.floor(i/width)
    if (x>l) visit(i-1)
    if (x<l+w-1) visit(i+1)
    if (y>t) visit(i-width)
    if (y<t+h-1) visit(i+width)
    if (x===l || x===l+w-1 || y===t || y===t+h-1) touches=true
  }
  return { bits, confidence:touches?'boundary-contact':'bounded-seed' }
}

function raster(spec, src, dir) {
  const {width,height}=src
  if (spec.seed) return propose(spec,src)
  const bits=new Uint8Array(width*height)
  if (spec.full) return { bits:bits.fill(1) }
  let pixels, fileHash
  if (spec.alpha || spec.cutout) {
    const bytes=read(join(dir,spec.alpha??spec.cutout),maxBytes)
    const meta=inspectPng(bytes)
    if (meta.width!==width || meta.height!==height) throw new Error('Expected a full-canvas mask or cutout')
    pixels=decode(bytes,width,height)
    fileHash=sha256(bytes)
  } else {
    for (const pt of spec.polygon??[]) assertPoint(pt,src,1)
    const d=spec.path??'M'+spec.polygon.join('L')+'Z'
    const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+width+'" height="'+height+'">'+
      '<path d="'+d+'" fill-rule="evenodd"/></svg>'
    pixels=new Resvg(svg,{font:{loadSystemFonts:false}}).render().pixels
  }
  for (let i=0;i<bits.length;i++) bits[i]=Number(pixels[4*i+3]>=128)
  return { bits, custom:spec.cutout?pixels:undefined, fileHash }
}

function change(rows, action, src, dir) {
  const index = name => {
    const i=rows.findIndex(r=>r.id===name)
    if (i===-1) throw new Error('Unknown part '+name)
    return i
  }
  const row=rows[index(action.id)]
  if (action.op==='split') {
    if (action.mask.cutout) throw new Error('Split with a mask, not new paint')
    const {bits,confidence}=raster(action.mask,src,dir)
    for (let i=0;i<bits.length;i++) {
      bits[i]&=row.bits[i]
      row.bits[i]-=bits[i]
    }
    for (const r of rows) if (r.over.includes(row.id)) r.over.push(action.piece)
    rows.splice(index(row.id)+1,0,{ ...row,id:action.piece,pivot:action.pivot,bits,
      confidence:confidence??row.confidence,over:[...row.over],review:'pending' })
    row.review='pending'
  } else if (action.op==='merge') {
    const other=rows[index(action.from)]
    if (other===row || other.custom || row.custom || row.solid!==other.solid)
      throw new Error('Merge only distinct source masks with compatible paint')
    for (let i=0;i<row.bits.length;i++) row.bits[i]|=other.bits[i]
    rows.splice(index(other.id),1)
    if (row.parent===other.id) row.parent=other.parent
    row.over.push(...other.over)
    row.protect=[...new Set([...row.protect,...other.protect])]
    row.review='pending'
    for (const r of rows) {
      if (r.parent===other.id) r.parent=row.id
      r.over=[...new Set(r.over.map(n=>n===other.id?row.id:n))].filter(n=>n!==r.id)
    }
  } else {
    rows.splice(index(row.id),1)
    rows.splice(index(action.before),0,row)
    row.review='pending'
  }
}

// Limit a chroma key to the outside of a closed contour. A matching dial highlight
// or a pixel beside the mouth must not become a hole in the supporting surface.
function trim(bits, src, key) {
  const target=rgb(key.color), width=src.width
  const queue=key.edgeOnly ? new Uint32Array(bits.length) : null
  let head=0, tail=0
  function remove(i) {
    if (!bits[i] || !near(src.data,4*i,target,key.tolerance)) return
    bits[i]=0
    if (queue) queue[tail++]=i
  }
  for (let i=0;i<bits.length;i++) {
    if (!queue || !bits[i-width] || !bits[i+width] || !bits[i-1] || !bits[i+1] ||
        i%width===0 || i%width===width-1) remove(i)
  }
  while (head<tail) {
    const i=queue[head++]
    if (i%width) remove(i-1)
    if (i%width<width-1) remove(i+1)
    remove(i-width)
    remove(i+width)
  }
}

export function separate(plan,src,dir) {
  const rows=plan.parts.map(p=>{
    const region=raster(p.mask,src,dir)
    if (p.key) trim(region.bits,src,p.key)
    return { ...p,over:[...p.over],confidence:'authored',...region }
  })
  const ids=new Set(rows.map(p=>p.id))
  if (ids.size!==rows.length) throw new Error('Duplicate part ID')
  for (const action of plan.edits) {
    if (action.op==='split' && rows.length>=64) throw new Error('Too many active parts')
    if (action.piece && ids.has(action.piece)) throw new Error('Reused part ID')
    if (action.piece) ids.add(action.piece)
    change(rows,action,src,dir)
  }
  const byId=new Map(rows.map(p=>[p.id,p]))
  for (const row of rows) {
    assertPoint(row.pivot,src,1)
    const seen=new Set([row.id])
    let p=row
    while (p.parent) {
      if (seen.has(p.parent) || !byId.has(p.parent)) throw new Error('Invalid parent chain for '+row.id)
      seen.add(p.parent)
      p=byId.get(p.parent)
    }
    for (const name of row.over)
      if (!byId.has(name)||rows.indexOf(byId.get(name))>=rows.indexOf(row)) throw new Error('Invalid paint order for '+row.id+' over '+name)
  }
  for (const check of plan.checks) {
    if (!byId.has(check.id)) throw new Error('Unknown check target')
    if (check.probe) assertPoint(check.probe,src)
    if (!!check.probe!==!!check.expected) throw new Error('Supply both probe and expected color')
  }

  // Every visible pixel has one source owner. Lower masks can only use explicitly
  // supplied paint behind it, never a second copy of the foreground's ink.
  const owner=new Int16Array(src.width*src.height).fill(-1)
  const overlaps=[]
  for (const [index,row] of rows.entries()) {
    for (const back of rows.slice(0,index)) {
      let count=0
      for (let i=0;i<owner.length;i++) if (row.bits[i] && back.bits[i]) count++
      if (!count) continue
      if (!row.over.includes(back.id)) throw new Error('Undeclared overlap '+row.id+' over '+back.id+' ('+count+' px)')
      overlaps.push({front:row.id,back:back.id,pixels:count})
    }
    for (let i=0;i<owner.length;i++) if (row.bits[i]) owner[i]=index
  }
  let gaps=0
  for (let i=0;i<owner.length;i++) if (owner[i]===-1 && src.data[4*i+3]>=128) gaps++
  if (gaps) throw new Error('Unassigned visible pixels: '+gaps)
  return {rows,owner,overlaps,gaps}
}
