/** Build the child from a checked parent. All writes belong to one
 * SQLite transaction. Only the range selected by the action gets drawn. */
import {levels,type Level} from '../../../examples/life/lantern/stage.mts'
import type {Bytes} from '../../../examples/life/storage.mts'
import {type Catalog} from './catalog.ts'
import {delta,detachMovies,digest,stats,type Request,type Tree} from './model.ts'
import {moveReply} from './below-media.ts'
import {glassRecord} from './layout.ts'
import {celPath,checkSource,prepare,type Change,type Page,type Plan} from './below-plan.ts'
import {processDrawings,type Task} from './pool.ts'

type Difference={t:number,levels:Level[],vectors:Level[]}
type Work={db:Catalog,plan:Plan,tree:Tree,changed:Difference[]}
type Print={page:Page,job:Request,files:Bytes}
type Row=Page['row']

function put(work:Work,path:string,value:object){
  const data=Buffer.from(JSON.stringify(value)+'\n')
  work.tree.set(path,work.db.store([data]))
}

function checkFrame(before:Row,after:Row,plan:Plan){
  if(before.shared!==after.shared||after.part!==before.part||after.t!==before.t||
     before.width!==after.width||before.pixel!==after.pixel||before.tick!==after.tick||
     before.local!==after.local||after.take.answerDelay!==plan.report.to.answerDelay)
    throw Error('Changed camera or mixed timing at frame '+before.t)
}

function differences(page:Page,next:Row){
  const {row,keys}=page
  const png=levels.filter(k=>row.layers[k]!.png!==next.layers[k]!.png)
  const vectors=levels.filter(k=>row.layers[k]!.svg!==next.layers[k]!.svg)
  for(const k of new Set([...png,...vectors])){
    if(!keys.includes(k))throw Error('Unexpected change at frame '+row.t+' on '+k)
  }
  return {t:row.t,levels:png,vectors}
}

function conflict(t:number,k:Level){
  throw Error('Manual drawing at frame '+t+' on '+k+' would change. Keep it and start from the unpainted take.')
}
function replace(work:Work,print:Print,level:Level){
  const {page,job,files}=print
  const bytes=files[level]!
  const path=celPath(page.row.t,level)
  const prior=work.tree.get(path)!
  if(prior.hash===digest(bytes))return
  if('blocks' in prior)conflict(page.row.t,level)
  work.tree.set(path,{level,draw:job,hash:digest(bytes),bytes:bytes.length})
}

function acceptDrawing(work:Work,print:Print){
  const {page,files}=print,raw=JSON.parse(files.Record!.toString())
  const row=glassRecord.parse(raw)
  checkFrame(page.row,row,work.plan)
  const change=differences(page,row)
  const sizes:Record<string,number>={}
  for(const level of levels){
    const data=files[level]!
    if(row.layers[level]?.png!==digest(data))throw Error('Damaged render on '+level)
    sizes[level]=data.length
    if(change.levels.includes(level))replace(work,print,level)
  }
  if(page.row.celBytes)raw.celBytes=sizes
  put(work,page.path,raw)
  if(change.levels.length||change.vectors.length)work.changed.push(change)
}

function task(work:Work,page:Page):Task{
  const take=work.plan.report.to
  const {t,pixel,width}=page.row
  const job:Request={scene:'below',view:'glass',t,pixel,take}
  const accept=(files:Bytes)=>acceptDrawing(work,{page,job,files})
  return {job,recordWidth:width,levels:[...levels],accept}
}

function schedule(work:Work){
  const tasks:Task[]=[]
  const take=work.plan.report.to
  put(work,'Take.json',take)
  for(const page of work.plan.records){
    if(page.keys.length)tasks.push(task(work,page))
    else put(work,page.path,{...page.raw,take})
  }
  return tasks
}

async function apply(work:Work,o:Change){
  const {db,plan,tree,changed}=work
  const {snapshot:base,report}=plan
  const moviesInBase=detachMovies(tree)
  const before=db.size()
  const result=await db.append(o.name,async()=>{
    if(report.effects)moveReply(db,plan,tree)
    const tasks=schedule(work)
    await processDrawings(tasks,o.jobs,o.progress)
    await checkSource(base)
    return delta(o.name,base.doc.directories,tree,base,base.doc.source)
  })
  changed.sort((a,b)=>a.t-b.t)
  return {...report,...stats(result),plan:false,redrawn:report.frames.length,changed,
    moviesInBase,catalogBytes:db.size(),addedBytes:db.size()-before}
}

async function preview(plan:Plan,o:Change){
  const {manual,to}=plan.report
  const pages=new Map(plan.records.map(p=>[p.row.t,p.row]))
  const tasks:Task[]=manual.filter(m=>m.affected).map(({frame:t,level})=>{
    const row=pages.get(t)!
    const job:Request={scene:'below',view:'glass',t,pixel:row.pixel,take:to}
    const saved=plan.snapshot.tree.get(celPath(t,level))!
    const accept=(out:Bytes)=>{
      const hash=digest(out[level]!)
      if(row.layers[level]!.png!==hash&&saved.hash!==hash)conflict(t,level)
    }
    return {job,levels:[level],accept}
  })
  await processDrawings(tasks,o.jobs)
  return {...plan.report,plan:true,redrawn:0,checkedPaint:tasks.length,changedDrawings:0,addedBytes:0}
}

export async function belowRetake(db:Catalog,o:Change){
  const plan=await prepare(db,o)
  if(o.plan)return preview(plan,o)
  const tree:Tree=new Map(plan.snapshot.tree)
  return apply({db,plan,tree,changed:[]},o)
}
