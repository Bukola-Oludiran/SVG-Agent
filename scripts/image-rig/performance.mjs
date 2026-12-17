import { mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { z } from 'zod'
import { assemble } from './bind.mjs'
import { buildShot, compileMotion, evaluateFilm, parseFilm } from './handoff.mjs'
import { publish, read, performanceInput } from './jobs.mjs'
import { sha256, version } from './release.mjs'

const id=z.string().regex(/^[a-zA-Z_][a-zA-Z_0-9.-]{0,95}$/)
const frame=z.number().int().nonnegative()
const digest=z.string().regex(/^[a-f0-9]{64}$/)
const cuts=z.array(z.object({id,frame,x:z.number(),y:z.number(),scale:z.number().positive()}).strict()).min(1)
const edit=z.object({
  turn:z.object({layer:id,tracks:z.array(id),start:frame,end:frame,delay:frame.positive()}).strict(),
  grip:z.object({layer:id,from:id,to:id,start:frame,end:frame}).strict(),
}).strict()
const contract=z.object({
  source:digest,trace:digest,groups:z.array(z.object({id,body:z.string()}).strict()).min(1),
  binding:z.record(z.string(),z.unknown()),cuts,edit,
  design:z.object({palette:z.record(z.string(),z.string()),landmarks:z.record(z.string(),z.unknown()),
    redraws:z.array(z.string()),proportions:z.record(z.string(),z.number())}).strict(),
  contacts:z.array(z.object({start:frame,end:frame,a:id,b:id}).strict()).min(1),
  points:z.record(z.string(),z.object({target:id,local:z.tuple([z.number(),z.number()])}).strict()),
}).strict()

// Every shot refers to one Studio project. Cuts must not restart local time.
export function direct(film,chart) {
  const list=cuts.parse(chart), length=film.shots[0].durationFrames
  if(film.shots.length!==1||list[0].frame!==0)throw Error('Expected one continuous take from frame zero')
  const shots=list.map(({id,frame,x,y,scale},i)=>{
    const end=list[i+1]?.frame??length
    if(frame>=end||end>length)throw Error('Invalid cut')
    return {id,project:film.shots[0].project,motionStartFrame:frame,durationFrames:end-frame,
      camera:[{frame:0,x,y,scale}]}
  })
  const result=parseFilm({...film,shots})
  for(let i=0;i<length;i++)if(evaluateFilm(result,i).motionTime!==i/result.fps)
    throw Error('Performance clock restarted')
  return result
}

export function revise(motion,sheet,change) {
  const {turn,grip}=edit.parse(change)
  const next=structuredClone({motion,sheet})
  const layer=id=>next.sheet.layers.find(l=>l.id===id)
  const face=layer(turn.layer),hand=layer(grip.layer)
  if(!face||!hand||face===hand||turn.end<=turn.start||grip.end<=grip.start||
    grip.from===grip.to||!hand.drawings.includes(grip.to))throw Error('Invalid edit owners')
  const ranges=face.ranges
  const a=ranges.findIndex(r=>r.start===turn.start),b=ranges.findIndex(r=>r.start===turn.end)
  if(a<=0||b<=a||turn.end+turn.delay>=ranges[b].end||
     ranges.slice(a-1,b+1).some(r=>r.correction)||
     sheet.cuts?.some(c=>c>=turn.start&&c<=turn.end+turn.delay))throw Error('Turn crosses a hold or cut')
  for(let i=a;i<=b;i++){
    if(ranges[i-1].end!==ranges[i].start)throw Error('Unresolved turn holds')
    ranges[i-1].end+=turn.delay
    ranges[i].start+=turn.delay
  }
  if(new Set(turn.tracks).size!==turn.tracks.length)throw Error('Repeated track')
  for(const id of turn.tracks){
    const track=next.motion.tracks.find(t=>t.id===id)
    if(!track||track.repeat)throw Error('Expected an explicit turn track')
    let moved=0,last=-1
    for(const key of track.keys){
      const f=Math.round(key.time*sheet.fps)
      if(Math.abs(key.time*sheet.fps-f)>1e-6)throw Error('Use frame-aligned keys')
      if(f>=turn.start-1&&f<=turn.end){key.time=(f+turn.delay)/sheet.fps;moved++}
      if(key.time<=last||key.time>sheet.frames/sheet.fps)throw Error('Timing collision')
      last=key.time
    }
    if(!moved)throw Error('No matching keys')
  }
  const range=hand.ranges.find(r=>r.drawing===grip.from&&r.start===grip.start&&r.end===grip.end)
  if(!range||range.correction)throw Error('Stale grip range')
  range.drawing=grip.to
  return next
}

export function contactChart(points,contacts,frames,fps) {
  for(const {a,b,start,end} of contacts)
    if(!Object.hasOwn(points,a)||!Object.hasOwn(points,b)||a===b||start>=end||end>frames)
      throw Error('Invalid contact')
  if(frames>256)throw Error('Split contact studies longer than 256 frames')
  const events=Array.from({length:frames},(_,f)=>{
    const pairs=contacts.filter(r=>r.start<=f&&f<r.end).map(r=>[r.a,r.b])
    if(!pairs.length)throw Error('Unsupported frame '+f)
    return {id:'sample-'+f,time:f/fps,pairs}
  })
  return {version:1,points,events}
}

export function performance(input) {
  const data=contract.parse(input)
  const {art,plan}=assemble(data.groups,data.binding.shot.width,data.binding)
  const {shot,motion,exposures}=plan
  const events=contactChart(data.points,data.contacts,shot.frames,shot.fps)
  for(const {target} of Object.values(data.points))
    if(!art.includes(' id="'+target+'"'))throw Error('Unknown contact target '+target)
  const take=(motion,sheet)=>direct(buildShot(art,motion,shot,sheet),data.cuts)
  const original=take(motion,exposures)
  const pickup=revise(motion,exposures,data.edit)
  const revision=take(pickup.motion,pickup.sheet)
  const clocks=[original,revision].map(f=>compileMotion(f.projects.study.motion))
  const {turn,grip}=data.edit
  const owners=new Set([...motion.tracks.filter(t=>turn.tracks.includes(t.id)).map(t=>t.target),
    ...exposures.layers.filter(l=>l.id===turn.layer||l.id===grip.layer).flatMap(l=>l.drawings)])
  const changed=[]
  for(let f=0;f<shot.frames;f++){
    const [a,b]=clocks.map(c=>c.sample(f/shot.fps))
    const locked=rows=>JSON.stringify(rows.filter(r=>!owners.has(r.target)))
    if(locked(a)!==locked(b))throw Error('Other movement changed at '+f)
    if(JSON.stringify(a)!==JSON.stringify(b))changed.push(f)
  }
  return {data,art,plan,pickup,original,revision,events,changed}
}

export function perform(key,flags){
  const job=performanceInput(key,flags.run,flags.trace)
  const input=JSON.parse(read(resolve(flags.plan),8*1024*1024))
  if(input.source!==job.accepted.source.sha256||input.trace!==sha256(job.whole))
    throw Error('Plan belongs to another design')
  const {data,art,plan,pickup,original,revision,events,changed}=performance(input)
  job.start()
  const save=(name,value)=>publish(join(job.path,name),typeof value==='string'?Buffer.from(value):value)
  save('brief.md',plan.brief+'\n')
  save('design.json',data.design)
  save('cuts.json',data.cuts)
  save('edit.json',data.edit)
  save('study.json',{key,version,run:flags.run,source:data.source,trace:data.trace,art:sha256(art),changed})
  for(const [dir,motion,sheet,film] of [['source',plan.motion,plan.exposures,original],
    ['pickup',pickup.motion,pickup.sheet,revision]]){
    mkdirSync(join(job.path,dir),{mode:0o700})
    save(dir+'/art.svg',art)
    for(const [id,body] of Object.entries({motion,shot:plan.shot,exposures:sheet,events}))
      save(dir+'/'+id+'.json',body)
    save(dir+'/film.json',film)
  }
  return {path:job.path,frames:plan.shot.frames,changed:changed.length,next:'verify-contacts-and-review'}
}
