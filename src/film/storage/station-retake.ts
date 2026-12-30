/** A station timing edit can leave the previous world, drawing and
 * layer reference in place outside the changed action. Keep an explicit
 * test of the camera-dependent limits, including the focus pull. */
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {type Catalog} from './catalog.ts'
import {delta,digest,detachMovies,stats,numberFor,type Request,type Tree} from './model.ts'
import {trainRecord} from './layout.ts'
import {bundle} from './source.ts'
import {processDrawings,type Task} from './pool.ts'
import type {Options} from './save.ts'
import {levels} from '../../../examples/life/station/scene.mts'
import {takeSchema,type Take} from '../../../examples/life/station/score.mts'
import {stationEnd} from '../../../examples/life/station/leap.mts'
import {plan} from '../../../examples/life/station/exchange.mts'

export type Timing=Options&{base:string;releaseDelay?:number;arrivalDelay?:number}
export function changedAction(t:number,before:Required<Take>,after:Required<Take>){
  const release=before.releaseDelay!==after.releaseDelay
  const arrival=before.arrivalDelay!==after.arrivalDelay
  if(before.performance==='turn'||t>stationEnd)return false
  // The giver relaxes after transfer. Allow for separation, the wrist
  // settling at 302 + delay and the camera pivot settling four rows later.
  if(release&&t>plan().transfer&&t<306+Math.max(before.releaseDelay,after.releaseDelay))return true
  // Include the first anticipatory looks and the ears and pupils during
  // the listening cut. The distant train has no live bird pose.
  return arrival&&before.performance==='film'&&t>=370
}
function effects(take:Take){
  const path=fileURLToPath(new URL('../../../examples/life/station/foley.py',import.meta.url))
  const f=spawnSync('python3',['-B',path,'-','--take','-'],{input:JSON.stringify(take),
    maxBuffer:8*1024*1024,timeout:120000,env:{...process.env,OPENBLAS_NUM_THREADS:'1'}})
  if(f.error)throw f.error
  if(f.status!==0||f.stdout.length!==7104044)throw Error('Station effects failed '+f.stderr.toString().slice(-490))
  return f.stdout
}
export async function stationRetake(db:Catalog,o:Timing){
  const before=db.size(),touched:number[]=[],tasks:Task[]=[],moviesInBase:string[]=[]
  let kept=0,sound=false
  const snap=await db.append(o.name,async()=>{
    const base=db.open(o.base),source=base.doc.source
    if(!source||source.hash!==digest(await bundle()))throw Error('Use the engine saved with the base project')
    const tree:Tree=new Map(base.tree)
    const read=(key:string)=>{
      const f=base.tree.get(key)
      if(!f||!('blocks' in f)||f.bytes>1048576)throw Error('Check the original record '+key)
      return JSON.parse(db.bytes(f).toString())
    }
    moviesInBase.push(...detachMovies(tree))
    const old=takeSchema.parse(read('Take.json'))
    const take=takeSchema.parse({...old,arrivalDelay:o.arrivalDelay??old.arrivalDelay,
      releaseDelay:o.releaseDelay??old.releaseDelay})
    if(JSON.stringify(take)===JSON.stringify(old))throw Error('The take is unchanged')
    if(take.performance==='turn'||(take.performance==='exchange'&&take.arrivalDelay!==old.arrivalDelay))
      throw Error('The selected study does not contain this action')
    const json=(path:string,obj:unknown)=>tree.set(path,db.store([Buffer.from(JSON.stringify(obj)+'\n')]))
    json('Take.json',take)
    const wav='main/inputs/Zephyr.wav'
    for(const [path,entry] of base.tree){
      if(/\.(wav|flac|aac|m4a|mp3|aiff?)$/i.test(path)){
        if(path!==wav||!('blocks' in entry))throw Error('Keep custom audio on the base take')
        sound=true
        continue
      }
      const match=/^main\/records\/(\d{4})\.json$/.exec(path)
      if(!match)continue
      const original=read(path),row=trainRecord.parse(original)
      const {t,view,width,pixel}=row
      if(!pixel||t!==Number(match[1])||JSON.stringify(old)!==JSON.stringify(row.take))throw Error('Mixed takes at '+path)
      const key=(k:string)=>view+'/inputs/'+k+'.'+numberFor(t)+'.png'
      for(const level of levels){
        const ref=tree.get(key(level))
        if(!ref||!('draw' in ref)||ref.draw.scene!=='station'||ref.hash!==row.layers[level]?.png)
          throw Error('Start from the unedited base. Preserve overlays separately at '+key(level))
      }
      if(!changedAction(t,old,take)){
        json(path,{...original,take})
        kept++
        continue
      }
      const job:Request={scene:'station',view,t,pixel,take}
      tasks.push({job,levels:[...levels],recordWidth:width,accept(data){
        const current=JSON.parse(data.Record!.toString())
        const verified=trainRecord.parse(current)
        if(verified.t!==t||verified.pixel!==pixel||JSON.stringify(take)!==JSON.stringify(verified.take))
          throw Error('Unexpected exposure at '+path)
        touched.push(t)
        const sizes:Record<string,number>={}
        for(const level of levels){
          const b=data[level]!,hash=digest(b)
          if(verified.layers[level]?.png!==hash)throw Error('Wrong layer hash at '+key(level))
          sizes[level]=b.length
          if(hash!==tree.get(key(level))!.hash)tree.set(key(level),{level,draw:job,hash,bytes:b.length})
        }
        if(row.celBytes)current.celBytes=sizes
        json(path,current)
      }})
    }
    if(!kept&&!tasks.length)throw Error('Missing station records')
    if(sound){
      const prior=base.tree.get(wav)!
      if(!('blocks' in prior)||digest(effects(old))!==prior.hash)throw Error('Preserve the edited soundtrack on its original take')
      tree.set(wav,db.store([effects(take)]))
    }
    await processDrawings(tasks,o.jobs,o.progress)
    return delta(o.name,base.doc.directories,tree,base,source)
  })
  return {...stats(snap),redrawn:tasks.length,reused:kept,moviesInBase,effects:sound,
    frames:touched.sort((a,b)=>a-b),catalogBytes:db.size(),addedBytes:db.size()-before}
}
