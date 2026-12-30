import {join,dirname,resolve} from 'node:path'
import {writeFileSync} from 'node:fs'
import {Catalog,requireSpace,fileDigest} from './catalog.ts'
import {createFile,stage} from './files.ts'
import {digest,nameSchema,cameras,type Snapshot,type Tree,type Request} from './model.ts'
import {processDrawings,type Task} from './pool.ts'
import type {Options} from './save.ts'

export interface Restore extends Omit<Options,'base'>{
  out?:string;camera?:string;frames?:string;levels?:string;reserve:number;plan?:boolean;quick?:boolean
}

export function frames(s:string){
  const wanted=new Set<number>()
  for(const group of s.split(',')){
    const m=/^(\d{1,6})(?:-(\d{1,6}))?$/.exec(group),a=Number(m?.[1]),b=Number(m?.[2]??a)
    if(!m||a<1||b<a||b>100000)throw Error('Use one-based frame numbers or inclusive ranges')
    for(let t=a;t<=b;t++)wanted.add(t)
  }
  return wanted
}
export function select(s:Snapshot,o:Restore){
  const filtered=Boolean(o.frames||o.levels)
  const timings=o.frames?frames(o.frames):undefined
  const levels=o.levels?new Set(o.levels.split(',').map(k=>nameSchema.parse(k.trim()))):undefined
  const found=new Set<number>(),names=new Set<string>()
  const pairs=new Set<string>()
  const dirs=new Set<string>(),tree:Tree=new Map()
  if(o.camera&&(!cameras.safeParse(o.camera).success||!s.doc.directories.includes(o.camera)))
    throw Error('Camera unavailable')
  const inScope=(p:string)=>!o.camera||p===o.camera||p.startsWith(o.camera+'/')
  if(!filtered)for(const d of s.doc.directories)if(inScope(d))dirs.add(d)
  for(const [p,f] of s.tree){
    if(!inScope(p)&&!(p==='Take.json'&&!filtered))continue
    if(filtered){
      const m=/(?:^|\/)inputs\/([^/]+)\.(\d+)\.png$/.exec(p)
      const vector=/(?:^|\/)Vectors\/(\d+)\.json\.gz$/.exec(p)
      if(!m&&!vector)continue
      const t=Number(m?.[2]??vector?.[1]),key=m?.[1]??'Vectors'
      if(timings&&!timings.has(t)||levels&&!levels.has(key))continue
      found.add(t);names.add(key)
      if(timings&&levels)pairs.add(t+'/'+key)
      for(let d=dirname(p);d!=='.';d=dirname(d))dirs.add(d)
    }
    tree.set(p,f)
  }
  if(timings)for(const t of timings)if(!found.has(t))throw Error('Missing requested drawing '+t)
  if(levels)for(const level of levels)if(!names.has(level))throw Error('Missing requested layer '+level)
  if(timings&&levels)for(const t of timings)for(const k of levels)
    if(!pairs.has(t+'/'+k))throw Error('Missing requested layer '+k+' at '+t)
  if(!tree.size&&filtered)throw Error('No matching drawings')
  return {tree,dirs:[...dirs].sort()}
}
export async function restore(catalog:Catalog,o:Restore){
  if(o.quick&&o.out)throw Error('A checkout must reproduce all selected data')
  const snap=catalog.open(o.name)
  const {tree,dirs}=select(snap,o)
  let bytes=0,allocatedEstimate=(dirs.length+1)*4096,generated=0
  for(const f of tree.values()){
    bytes+=f.bytes;allocatedEstimate+=Math.ceil(f.bytes/4096)*4096
    if('draw' in f)generated++
  }
  const estimate={name:o.name,files:tree.size,bytes,allocatedEstimate,generated,reserve:o.reserve}
  if(o.plan){
    const available=requireSpace(dirname(resolve(o.out!)),0,0)
    return {...estimate,available,fits:available>=allocatedEstimate+o.reserve}
  }
  if(snap.doc.source)catalog.read(snap.doc.source)
  let checked=0
  await stage(o.out,dirs,allocatedEstimate,o.reserve,async root=>{
    const groups=new Map<string,{job:Request;keys:{path:string;level:string;hash:string;bytes:number}[]}>()
    for(const [path,f] of tree){
      if('draw' in f){
        if(o.quick)continue
        const key=JSON.stringify(f.draw)
        if(!groups.has(key))groups.set(key,{job:f.draw,keys:[]})
        groups.get(key)!.keys.push({path,level:f.level,hash:f.hash,bytes:f.bytes})
      }else{
        if(root){
          requireSpace(root,f.bytes,o.reserve)
          createFile(join(root,path),!!f.exec,push=>catalog.read(f,push))
        }else catalog.read(f)
        checked++
      }
    }
    const tasks:Task[]=[...groups.values()].map(({job,keys})=>({job,levels:[...new Set(keys.map(k=>k.level))],
      accept(data){
        for(const {path,level,hash,bytes} of keys){
          const b=data[level]
          if(!b||b.length!==bytes||digest(b)!==hash)
            throw Error('Rebuilt bytes differ at '+path+'. Use the original engine from storage source.')
          if(root){
            requireSpace(root,bytes,o.reserve)
            writeFileSync(join(root,path),b,{flag:'wx'})
          }
          checked++
        }
      }}))
    await processDrawings(tasks,o.jobs,o.progress)
    if(root)for(const [p,f] of tree)if(fileDigest(join(root,p))!==f.hash)throw Error('Readback failed '+p)
  })
  return {...estimate,checked,skipped:tree.size-checked,out:o.out}
}
