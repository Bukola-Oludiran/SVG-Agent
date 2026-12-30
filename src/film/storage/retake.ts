/** Recast or delay the handoff without copying a camera tree. A manual cel
 * is never silently replaced. Revisions operate on the editable project,
 * not on the old encodes or review material. */
import {Catalog} from './catalog.ts'
import {delta,digest,detachMovies,stats,numberFor,type Request,type Tree} from './model.ts'
import {cameraRecord} from './layout.ts'
import {bundle} from './source.ts'
import {processDrawings,type Task} from './pool.ts'
import type {Options} from './save.ts'
import {act,takeSchema,recipe} from '../../../examples/life/return/score.mts'
import {signature} from '../../../examples/life/return/drawing.mts'
import {levels} from '../../../examples/life/return/scene.mts'

type Edit=Options&{base:string;answerDelay?:number;plan?:boolean;carrier?:string;delay?:number;releaseDelay?:number;arrivalDelay?:number;angle?:string;load?:string}
export async function retake(db:Catalog,o:Edit){
  const original=db.open(o.base)
  if(original.doc.directories.includes('glass')){
    const other=[o.carrier,o.delay,o.load,o.angle,o.releaseDelay,o.arrivalDelay]
    if(other.some(v=>v!==undefined))throw Error('Use only --answer-delay for below')
    return (await import('./below-retake.ts')).belowRetake(db,o)
  }
  if(o.answerDelay!==undefined||o.plan)throw Error('Use --answer-delay and --plan on a below take')
  if(original.doc.directories.includes('shadow'))throw Error('Produce a new umbra take to change the scene')
  if(original.doc.directories.includes('signal'))throw Error('Produce a new farewell take to change direction')
  if(original.doc.directories.includes('lamp')){
    if([o.delay,o.releaseDelay,o.arrivalDelay,o.carrier].some(v=>v!==undefined))
      throw Error('Use --load or --angle on a lantern study')
    return (await import('./lantern-retake.ts')).lanternRetake(db,o)
  }
  if(o.load!==undefined||o.angle!==undefined)throw Error('Use --load and --angle on lantern studies only')
  const station=[...original.tree.keys()].some(p=>/^main\/records\/\d{4}\.json$/.test(p))
  if(station){
    if(o.delay!==undefined||o.carrier!==undefined)throw Error('Use --release-delay or --arrival-delay for station')
    return (await import('./station-retake.ts')).stationRetake(db,o)
  }
  if(o.releaseDelay!==undefined||o.arrivalDelay!==undefined)throw Error('Use --delay or --carrier for return')
  const before=db.size(),touched=new Set<number>()
  const tasks:Task[]=[]
  let kept=0
  const moviesInBase:string[]=[]
  const snapshot=await db.append(o.name,async()=>{
    const base=db.open(o.base)
    const source=base.doc.source
    if(!source||source.hash!==digest(await bundle()))throw Error('Use the engine saved with the base project')
    const tree:Tree=new Map(base.tree)
    const read=(k:string)=>{
      const ref=base.tree.get(k)
      if(!ref||!('blocks' in ref))throw Error('Missing original metadata '+k)
      return db.bytes(ref).toString()
    }
    moviesInBase.push(...detachMovies(tree))
    const old=takeSchema.parse(JSON.parse(read('Take.json')))
    const take=takeSchema.parse({carrier:o.carrier??old.carrier,delay:o.delay??old.delay})
    if(take.delay===old.delay&&take.carrier===old.carrier)throw Error('The take is unchanged')
    tree.set('Take.json',db.store([Buffer.from(JSON.stringify(take)+'\n')]))
    const cast=new Map<string,string[]>(),world=new Map<number,string>()
    let count=0
    for(const [path] of base.tree){
      const file=/^(river|tower|close)\/records\/(\d{4})\.json$/.exec(path)
      if(!file)continue
      count++
      const original=JSON.parse(read(path))
      const row=cameraRecord.parse(original)
      const {t,view,pixel,width}=row
      if(t!==Number(file[2])||view!==file[1]||!pixel||row.take.carrier!==old.carrier||row.take.delay!==old.delay)
        throw Error('Mixed camera sources at '+path)
      const key=(layer:string)=>view+'/inputs/'+layer+'.'+numberFor(t)+'.png'
      for(const level of levels){
        const ref=tree.get(key(level))
        if(!ref||!('draw' in ref)||ref.hash!==row.layers[level]?.png)
          throw Error('Keep manual changes as an overlay. Start from the unedited base at '+key(level))
      }
      // The exchange pressure can change after transfer. The last possible
      // effect is the withdrawing wrist settling at 79. Check pose identity
      // outside that interval before reusing an old view.
      const reuse=old.carrier===take.carrier&&(t<=recipe(take).transfer||t>=79)
      if(reuse){
        if(!world.has(t))world.set(t,signature(act(t,take)))
        if(world.get(t)===row.world){
          tree.set(path,db.store([Buffer.from(JSON.stringify({...original,take})+'\n')]))
          kept++
          continue
        }
      }
      const job:Request={scene:'return',view,t,pixel,take}
      tasks.push({job,levels:[...levels],recordWidth:width,accept(data){
        const current=JSON.parse(data.Record!.toString())
        const record=cameraRecord.parse(current)
        if(record.t!==t||record.view!==view||world.has(t)&&world.get(t)!==record.world)
          throw Error('Mismatched performance at '+path)
        world.set(t,record.world)
        touched.add(t)
        const sizes:Record<string,number>={}
        for(const level of levels){
          const bytes=data[level]!
          const hash=digest(bytes)
          if(record.layers[level]?.png!==hash)throw Error('Incorrect layer fingerprint '+key(level))
          sizes[level]=bytes.length
          if(hash!==tree.get(key(level))!.hash)tree.set(key(level),{draw:job,level,hash,bytes:bytes.length})
        }
        if(row.celBytes)current.celBytes=sizes
        tree.set(path,db.store([Buffer.from(JSON.stringify(current)+'\n')]))
        const csv=view+'/extras/Cast.csv'
        if(tree.has(csv)){
          if(!cast.has(csv))cast.set(csv,read(csv).split(/\r?\n/))
          const lines=cast.get(csv)!
          if(!lines[t]?.startsWith(t+','))throw Error('Wrong cast row at '+path)
          lines[t]=[t,current.cast[0].who,current.cast[1].who,current.state,Number(current.share.toFixed(8))].join(',')
        }
      }})
    }
    if(!count)throw Error('Expected a recorded Return Trip take')
    await processDrawings(tasks,o.jobs,o.progress)
    for(const [key,lines] of cast)tree.set(key,db.store([Buffer.from(lines.join(read(key).includes('\r\n')?'\r\n':'\n'))]))
    return delta(o.name,base.doc.directories,tree,base,source)
  })
  return {...stats(snapshot),redrawn:tasks.length,reused:kept,moviesInBase,frames:[...touched].sort((a,b)=>a-b),
    catalogBytes:db.size(),addedBytes:db.size()-before}
}
