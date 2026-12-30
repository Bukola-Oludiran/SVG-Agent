/** Validate the parent before allocating workers or starting a revision. */
import {z} from 'zod'
import {direction,exposure,range,takeSchema,type Edit} from '../../../examples/life/below/score.mts'
import {levels,type Level} from '../../../examples/life/lantern/stage.mts'
import {type Catalog} from './catalog.ts'
import {numberFor,digest,type Tree,type Snapshot} from './model.ts'
import {timing,soundPath,trackPath,timingPath} from './below-media.ts'
import {glassRecord} from './layout.ts'
import {bundle} from './source.ts'
import type {Options} from './save.ts'

export type Change=Options&{base:string,answerDelay?:number,plan?:boolean}
type RecordRow=z.infer<typeof glassRecord>
type Manual={frame:number,level:Level,affected:boolean}
export type Page={path:string,raw:object,row:RecordRow,keys:readonly string[]}
type Sheet={tree:Tree,edit:Edit,manual:Manual[],read:(path:string)=>Buffer}
export const celPath=(frame:number,layer:Level)=>'glass/inputs/'+layer+'.'+numberFor(frame)+'.png'

export function reader(db:Catalog,s:Snapshot){
  return (path:string)=>{
    const entry=s.tree.get(path)
    if(!entry||!('blocks' in entry))throw Error('Missing saved data '+path)
    return db.bytes(entry)
  }
}

export async function checkSource(s:Snapshot){
  if(!s.doc.source||s.doc.source.hash!==digest(await bundle()))
    throw Error('Use the engine saved with the base project')
}

export function validateMedia({tree,read}:Pick<Sheet,'tree'|'read'>,take:Edit['from']){
  for(const path of tree.keys()){
    if(/\.(wav|flac|aac|m4a|mp3|aiff?|vtt)$/i.test(path)&&![soundPath,trackPath].includes(path))
      throw Error('Keep additional sound or captions separate from this retake. Check '+path)
  }
  if(![soundPath,timingPath,trackPath].some(k=>tree.has(k)))return false
  const wav=read(soundPath),text=read(trackPath)
  const manifest=timing(take,digest(wav),digest(text))
  if(!read(timingPath).equals(manifest))throw Error('Timing, sound or captions have changed')
  return true
}

export function savedCel(tree:Tree,row:RecordRow,level:Level){
  const {t,pixel,layers}=row
  const path=celPath(t,level)
  const ref=tree.get(path)
  if(!ref||!layers[level]?.png)throw Error('Missing drawing '+path)
  if('blocks' in ref)return ref
  const job=ref.draw
  if(!takeSchema.safeParse(job.take).success||job.view!=='glass'||job.scene!=='below'||job.t!==t||job.pixel!==pixel||
    ref.level!==level||ref.hash!==layers[level].png||row.celBytes&&ref.bytes!==row.celBytes[level])
    throw Error('Check the generated drawing '+path)
  return ref
}

function validateCel(s:Sheet,{row,keys}:Page,level:Level){
  const ref=savedCel(s.tree,row,level)
  if('draw' in ref)return
  const frame=row.t
  s.read(celPath(frame,level))
  s.manual.push({frame,level,affected:keys.includes(level)})
}

function inspect(s:Sheet,path:string,t:number):Page{
  const raw=JSON.parse(s.read(path).toString())
  const row=glassRecord.parse(raw)
  if(row.t!==t||!row.pixel||row.pixel%32||row.pixel>3840||row.take.answerDelay!==s.edit.from.answerDelay)
    throw Error('Mixed performances at '+path)
  const part=s.edit.shots.find(q=>t>=q.first&&t<=q.last)
  const changed=exposure(t,s.edit.to).action!==row.action
  if(changed!==!!part||part&&part.shot!==row.part)throw Error('Unbound action at '+path)
  const page={path,raw,row,keys:part?.keys??[]}
  for(const level of levels)validateCel(s,page,level)
  return page
}

function pages(s:Sheet){
  const records:Page[]=[]
  for(const path of s.tree.keys()){
    const file=/^glass\/records\/(\d{4})\.json$/.exec(path)
    if(file)records.push(inspect(s,path,Number(file[1])))
  }
  if(!records.length)throw Error('Choose a recorded below take')
  return records.sort((a,b)=>a.row.t-b.row.t)
}

export async function prepare(db:Catalog,o:Change){
  const {base,name,answerDelay}=o
  if(answerDelay===undefined)throw Error('Set --answer-delay from 0 through 12')
  if(db.names().includes(name))throw Error('Choose a new revision name')
  const snapshot=db.open(base)
  await checkSource(snapshot)
  const read=reader(db,snapshot)
  db.read(snapshot.doc.source!)
  const old=takeSchema.parse(JSON.parse(read('Take.json').toString()))
  const edit=direction(old,answerDelay)
  const manual:Manual[]=[]
  const sheet={read,tree:snapshot.tree,edit,manual}
  const effects=validateMedia(sheet,edit.from),records=pages(sheet)
  const frames=records.filter(p=>p.keys.length).map(p=>p.row.t)
  const recorded=records.length,reused=recorded-frames.length
  const samples=(edit.to.answerDelay-edit.from.answerDelay)*48000/range.fps
  const report={base,name,...edit,samples,recorded,reused,frames,effects,manual}
  return {snapshot,report,records,read}
}
export type Plan=Awaited<ReturnType<typeof prepare>>
