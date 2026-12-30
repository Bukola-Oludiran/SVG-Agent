/** A take is an immutable file tree. Generated entries have an independent
 * expected digest. Edited drawings and non-procedural files use data blocks. */
import {createHash} from 'node:crypto'
import {z} from 'zod'

export const digest=(data:Uint8Array|string)=>createHash('sha256').update(data).digest('hex')
export const hashSchema=z.string().regex(/^[0-9a-f]{64}$/)
export const nameSchema=z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{0,95}$/)
export const keySchema=z.string().min(1).max(3000).refine(k=>
  !/[\\:\x00-\x1f]/.test(k)&&k.split('/').every(s=>!!s&&s!=='.'&&s!=='..'&&s.length<=255),'Unsafe project path')
export const compactScenes=z.enum(['return','station','lantern','farewell','umbra','below'])
export const cameras=z.enum(['river','tower','close','main','lamp','signal','shadow','glass'])
export const scenes=z.enum([...compactScenes.options,'answer','passage','keeper'])
export const request=z.object({
  scene:scenes,
  view:cameras,
  t:z.number().int().min(1).max(100000),
  pixel:z.number().int().min(32).max(3840).multipleOf(32),
  take:z.record(z.string(),z.unknown()),
}).strict()
export type Request=z.infer<typeof request>
const extent=z.number().int().min(0).max(Number.MAX_SAFE_INTEGER)
const header=z.object({hash:hashSchema,bytes:extent,exec:z.literal(true).optional()})
export const stored=header.extend({blocks:z.array(hashSchema)}).strict()
export const entry=z.union([stored,header.extend({draw:request,level:nameSchema}).strict()])
export type FileRef=z.infer<typeof entry>
export type Stored=z.infer<typeof stored>
export type Tree=Map<string,FileRef>
export const revision=z.object({
  format:z.literal(1),name:nameSchema,
  base:z.object({name:nameSchema,hash:hashSchema}).optional(),
  directories:z.array(keySchema),
  source:stored.optional(),
  updates:z.array(z.tuple([keySchema,entry])),
  removed:z.array(keySchema)
}).strict()
export type Revision=z.infer<typeof revision>
export interface Snapshot {hash:string; doc:Revision; tree:Tree}
export const numberFor=(t:number)=>String(t).padStart(4,'0')
export function pathCheck(dirs:string[],files:Iterable<string>){
  const used=new Set<string>(),folders=new Set(dirs)
  function check(k:string){
    keySchema.parse(k)
    const folded=k.normalize('NFC').toLowerCase()
    if(used.has(folded))throw Error('Ambiguous project path '+k)
    used.add(folded)
    if(k.includes('/')&&!folders.has(k.slice(0,k.lastIndexOf('/'))))throw Error('Missing directory for '+k)
  }
  dirs.forEach(check)
  for(const file of files)check(file)
}
export function delta(name:string,dirs:string[],tree:Tree,base?:Snapshot,source?:Stored):Revision{
  pathCheck(dirs,tree.keys())
  const updates:[string,FileRef][]=[]
  for(const [path,next] of tree){
    const old=base?.tree.get(path)
    // Preserve a parent's generator when the bytes did not change. A newly
    // pinned original must still replace an earlier procedural reference.
    if(old&&old.hash===next.hash&&old.bytes===next.bytes&&old.exec===next.exec&&
       ('draw' in old)===('draw' in next)&&(!('draw' in old)||base?.doc.source?.hash===source?.hash))continue
    updates.push([path,next])
  }
  return revision.parse({format:1,name,directories:dirs,source,base:base&&{name:base.doc.name,hash:base.hash},
    updates,removed:base?[...base.tree.keys()].filter(k=>!tree.has(k)):[]})
}

/** An archived preview remains available on the parent. Only drop a
 * generated scene preview from a child with changed artwork. */
export function detachMovies(tree:Tree){
  const removed:string[]=[]
  for(const k of tree.keys())if(/\.(mp4|mov|webm)$/i.test(k)){
    if(!/^(river|tower|close|main|lamp|signal|shadow|glass)(-\d{4}-\d{4})?\.mp4$/.test(k))
      throw Error('Work on the OpenToonz folder alone. Keep review material separate.')
    removed.push(k)
    tree.delete(k)
  }
  return removed
}

export function stats({tree,doc}:Snapshot){
  let bytes=0,generated=0,generatedBytes=0,changedDrawings=0
  for(const f of tree.values()){
    bytes+=f.bytes
    if('draw' in f){generated++;generatedBytes+=f.bytes}
  }
  for(const [p] of doc.updates)if(/(?:^|\/)inputs\/[^/]+\.\d+\.png$/.test(p))changedDrawings++
  return {name:doc.name,base:doc.base?.name,files:tree.size,bytes,generated,generatedBytes,
    updated:doc.updates.length,removed:doc.removed.length,changedDrawings,source:doc.source?.hash}
}
