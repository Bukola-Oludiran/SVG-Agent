import {join} from 'node:path'
import {Catalog,chunks,fileDigest} from './catalog.ts'
import {inventory,separate} from './files.ts'
import {delta,digest,detachMovies,stats,compactScenes,type Tree,type Request,type FileRef} from './model.ts'
import {locate,type Scene} from './layout.ts'
import {saveRecordings} from './voices.ts'
import {bundle} from './source.ts'
import {processDrawings,type Task} from './pool.ts'

export interface Options {name:string;base?:string;jobs:number;progress?:(done:number,total:number)=>void}
export interface Save extends Options {input:string;scene:Scene;proof?:string;overlay?:boolean;virtual?:boolean}

export async function save(catalog:Catalog,o:Save){
  separate(o.input,catalog.file)
  if(o.proof&&!compactScenes.safeParse(o.scene).success)throw Error('Independent compact records are only available for return, station, lantern, farewell, umbra and below')
  if(o.overlay&&(!o.base||o.scene!=='files'))throw Error('Use a base and file mode for an overlay')
  const before=catalog.size()
  if(o.proof)separate(o.proof,catalog.file)
  const original=inventory(o.input),evidence=o.proof?inventory(o.proof):undefined
  if(o.proof&&o.virtual)throw Error('Choose a proof or virtual cels')
  const candidates=locate(o.scene,original,evidence,o.virtual)
  if(o.scene!=='files'&&!candidates.size)throw Error('No matching drawings. Check the scene and project root')
  const grouped=new Map<string,{job:Request;keys:{key:string;level:string;hash:string}[]}>()
  const overrides:string[]=[],moviesInBase:string[]=[]
  const dialogue=o.scene==='farewell'&&candidates.values().next().value?.job.take.performance==='film'
  let addedVoices=0
  let edited=false
  const snap=await catalog.append(o.name,async()=>{
    const base=o.base?catalog.open(o.base):undefined
    const tree:Tree=new Map(o.overlay?base?.tree:[])
    const dirs=o.overlay?[...new Set([...base!.doc.directories,...original.dirs])].sort():[...original.dirs]
    const backup=candidates.size?catalog.store([await bundle()]):o.overlay?base?.doc.source:undefined
    const pin=(key:string)=>{
      const ref:FileRef=catalog.store(chunks(join(original.root,key)))
      if(original.files.get(key)!.exec)ref.exec=true
      tree.set(key,ref)
    }
    function compare(key:string,level:string,draw:Request,hash:string,expected:string){
      if(hash===expected)tree.set(key,{draw,level,hash,bytes:original.files.get(key)!.bytes})
      else {overrides.push(key);pin(key)}
    }
    if(o.virtual)for(const [key,{job,level,proof,virtualBytes}] of candidates){
      if(!proof||!virtualBytes)throw Error('No valid cel record for '+key)
      const directory=job.view+'/inputs'
      if(!dirs.includes(directory))dirs.push(directory)
      tree.set(key,{draw:job,level,hash:proof,bytes:virtualBytes})
    }
    for(const [key,file] of original.files){
      const candidate=candidates.get(key)
      if(!candidate||file.exec){
        if(o.overlay&&(!/\/inputs\/[^/]+\.\d+\.png$/.test(key)||!tree.has(key)))
          throw Error('Overlay must replace an existing project cel: '+key)
        if(o.overlay&&tree.get(key)?.hash===fileDigest(join(original.root,key)))continue
        if(o.overlay)edited=true
        pin(key)
        continue
      }
      const {job,level,proof}=candidate
      const hash=fileDigest(join(original.root,key)),prior=base?.tree.get(key)
      if(prior&&'draw' in prior&&prior.hash===hash&&base?.doc.source?.hash===backup?.hash){
        tree.set(key,prior)
        continue
      }
      if(proof){compare(key,level,job,hash,proof);continue}
      const id=JSON.stringify(job)
      if(!grouped.has(id))grouped.set(id,{job,keys:[]})
      grouped.get(id)!.keys.push({key,level,hash})
    }
    const tasks:Task[]=[...grouped.values()].map(({job,keys})=>({job,levels:keys.map(k=>k.level),
      accept(data){for(const {key,level,hash} of keys)compare(key,level,job,hash,digest(data[level]!))}}))
    await processDrawings(tasks,o.jobs,o.progress)
    if(dialogue)addedVoices=await saveRecordings(catalog,tree,dirs)
    original.unchanged();evidence?.unchanged()
    if(edited&&base?.doc.source&&tree.has('Take.json'))moviesInBase.push(...detachMovies(tree))
    const ordered=new Map([...tree].sort(([a],[b])=>a<b?-1:a>b?1:0))
    return delta(o.name,dirs,ordered,base,backup)
  })
  return {...stats(snap),...(dialogue?{addedVoices}:{}),moviesInBase,pinnedDifferences:overrides.sort(),rebuilt:grouped.size,
    catalogBytes:catalog.size(),addedBytes:catalog.size()-before}
}
