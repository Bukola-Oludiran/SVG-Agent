import {execFileSync} from 'node:child_process'
import {mkdtempSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it} from 'vitest'

function storage(...args:string[]){
  const command=['--import','tsx','cli.ts','storage',...args]
  return JSON.parse(execFileSync(process.execPath,command,{encoding:'utf8',stdio:['ignore','pipe','pipe']}))
}
function studio(run:(folder:string,db:string)=>void){
  const root=mkdtempSync(join(tmpdir(),'glass-'))
  try{run(root,join(root,'film','Take.sqlite'))}
  finally{rmSync(root,{recursive:true,force:true})}
}
function produce(root:string,range=[852,853],extra:string[]=[]){
  const file=join(root,'Take.json')
  writeFileSync(file,'{"performance":"film","answerDelay":0}')
  return storage('produce','--scene','below','--take',file,'--out',join(root,'film'),'--angles','glass',
    '--width','320','--cels','320','--jobs','1','--first',String(range[0]),'--last',String(range[1]),
    '--verify-all',...extra)
}

it('can save, reopen and plan the ripple from the compact glass camera',()=>studio((root,db)=>{
  const {report}=produce(root)
  expect(report.checks).toEqual({records:2,totalLayers:24,redrawnLayers:24})
  expect(readdirSync(join(root,'film')).sort()).toEqual(['Production.json','Take.json','Take.sqlite','glass-0852-0853.mp4'])
  expect(storage('verify',db,'--name','main','--camera','glass','--frames','852','--levels','Shadows,Crystal'))
    .toMatchObject({checked:2,generated:2,skipped:0})
  const plan=storage('shot',db,'--name','main','--plan','--frames','852-853','--out',join(root,'excerpt'))
  expect(plan).toMatchObject({camera:'glass',levels:12,first:852,last:853,sound:false})
}),150000)

import {readFileSync,existsSync} from 'node:fs'
import {Catalog} from '../src/film/storage/catalog.ts'
import {digest} from '../src/film/storage/model.ts'

function saved(file:string,name:string,path:string){
  const db=new Catalog(file,false,0)
  try{
    const ref=db.open(name).tree.get(path)
    if(!ref||!('blocks' in ref))throw Error('Missing '+path)
    return db.bytes(ref)
  }finally{db.close()}
}

it('keeps the full effect track and its captions in a compact project for a partial movie',()=>studio((root,db)=>{
  produce(root,[790,791],['--effects'])
  const wav=saved(db,'main','glass/inputs/Zephyr.wav')
  const text=saved(db,'main','glass/Effects.vtt')
  const timing=JSON.parse(saved(db,'main','glass/Timing.json').toString())
  expect(timing).toMatchObject({cues:{tap:790,second:815},mix:digest(wav),captions:digest(text)})
  expect(wav.length).toBe(2880000*4+44)
  expect(text.toString()).toContain('00:00:26.300 -->')
  const excerpt=readFileSync(join(root,'film','glass-0790-0791.vtt'),'utf8')
  expect(excerpt).toContain('00:00:00.000 --> 00:00:00.067')
  expect(excerpt).not.toContain('chirp')
  const dest=join(root,'source')
  storage('source',db,'--name','main','--out',dest)
  for(const key of ['below/captions.py','below/foley.py','below/chapter.json','below/check.mts','below/cue-strip.py',
    'below/preview.mts','below/README.md','station/finish.py'])
    expect(existsSync(join(dest,'examples/life',key)),key).toBe(true)
}),160000)

function checkExcerpt(db:string,out:string){
  const args=['--expose-gc','--import','tsx','examples/life/below/preview.mts',db,'late',out,'856','858','320']
  execFileSync(process.execPath,args,{stdio:'pipe'})
  const proof=JSON.parse(readFileSync(join(out,'Preview.json'),'utf8'))
  expect(proof).toMatchObject({effects:true,name:'late',first:856,last:858})
  expect(readdirSync(out).sort()).toEqual(['Preview.json','Preview.mp4','Preview.vtt'])
  const text=readFileSync(join(out,'Preview.vtt'),'utf8')
  expect(text).toContain('00:00:00.067 --> 00:00:00.100\n[A chirp from inside.]')
  const probe=['-v','error','-show_streams','-of','json',join(out,'Preview.mp4')]
  const [video,sound]=JSON.parse(execFileSync('ffprobe',probe,{encoding:'utf8'})).streams
  expect(video).toMatchObject({nb_frames:'3',duration:'0.100000'})
  expect(sound).toMatchObject({sample_rate:'48000',channels:2,duration:'0.100000'})
}

function retime(db:string,...options:string[]){
  return storage('retake',db,'--base','main','--name','late','--answer-delay','6',...options)
}

it('plans the complete reply read-only and counts the exposures available in this project',()=>studio((root,db)=>{
  produce(root,[888,891])
  const before=digest(readFileSync(db))
  const result=retime(db,'--plan')
  expect(result).toMatchObject({base:'main',name:'late',plan:true,from:{answerDelay:0},to:{answerDelay:6},
    samples:9600,recorded:4,reused:2,frames:[888,889],effects:false,manual:[]})
  expect(result.shots.map((s:{shot:string})=>s.shot)).toEqual(['listen','knock','ripple'])
  expect(result.cues.map((c:{key:string})=>c.key)).toEqual(['answer','tap','second','reply','settle'])
  expect(()=>retime(db,'--load','heavy','--plan')).toThrow(/answer-delay/)
  expect(()=>storage('retake',db,'--base','main','--name','main','--answer-delay','1','--plan')).toThrow(/name/)
  expect(digest(readFileSync(db))).toBe(before)
}),150000)

import {levels} from '../examples/life/lantern/stage.mts'
import {drawing as glass} from '../examples/life/below/drawing.mts'

function compareRow(db:string,name:string,t:number){
  const row=JSON.parse(saved(db,name,'glass/records/'+String(t).padStart(4,'0')+'.json').toString())
  const {celBytes,...record}=row
  const fresh=glass(t,{answerDelay:name==='late'?6:0})
  const clean=fresh.render(320,320,(k,bytes)=>expect(celBytes[k]).toBe(bytes.length)).record
  expect(record).toEqual(clean)
  return record
}

it('writes a new revision, retains the unchanged handles and reverses without drifting',()=>studio((root,db)=>{
  produce(root,[888,891])
  const before=compareRow(db,'main',888)
  const receipt=retime(db)
  expect(receipt).toMatchObject({redrawn:2,reused:2,frames:[888,889],plan:false})
  const next=compareRow(db,'late',888)
  const changed=levels.filter(k=>before.layers[k].png!==next.layers[k].png)
  expect(receipt.changed.find((q:{t:number})=>q.t===888)?.levels).toEqual(changed)
  expect(next.shared).toBe(before.shared)
  for(const f of [889,890,891])compareRow(db,'late',f)
  expect(compareRow(db,'main',888)).toEqual(before)
  const back=storage('retake',db,'--base','late','--name','back','--answer-delay','0')
  expect(back.samples).toBe(-9600)
  for(const f of [888,889,890,891])expect(compareRow(db,'back',f)).toEqual(compareRow(db,'main',f))
}),180000)

it('moves a saved reply without replacing the room sound and recovers the same WAV in reverse',()=>studio((root,db)=>{
  produce(root,[856,858],['--effects'])
  const sound='glass/inputs/Zephyr.wav',caption='glass/Effects.vtt'
  const first=saved(db,'main',sound)
  expect(retime(db)).toMatchObject({samples:9600,redrawn:3,effects:true})
  const next=saved(db,'late',sound)
  expect(first.equals(next)).toBe(false)
  expect(next.subarray(0,44+730*6400).equals(first.subarray(0,44+730*6400))).toBe(true)
  expect(next.subarray(44+889*6400).equals(first.subarray(44+889*6400))).toBe(true)
  expect(saved(db,'late',caption).toString()).toContain('00:00:26.500 -->')
  const manifest=JSON.parse(saved(db,'late','glass/Timing.json').toString())
  expect(manifest).toMatchObject({mix:digest(next),cues:{tap:796,second:821,reply:858}})
  checkExcerpt(db,join(root,'new'))
  storage('retake',db,'--base','late','--name','back','--answer-delay','0')
  expect(first.equals(saved(db,'back',sound))).toBe(true)
  expect(saved(db,'back',caption).equals(saved(db,'main',caption))).toBe(true)
}),180000)

import {mkdirSync} from 'node:fs'
function paint(root:string,db:string,{name,level}:{name:string,level:string}){
  const folder=join(root,name,'glass','inputs')
  mkdirSync(folder,{recursive:true})
  const png=glass(1642,{}).png('Sky',320)
  const file=level+'.0852.png'
  writeFileSync(join(folder,file),png)
  storage('save',db,'--name',name,'--base','main','--overlay','--from',join(root,name))
  return {key:'glass/inputs/'+file,png}
}
function fromPainting(db:string,base:string,...flags:string[]){
  return storage('retake',db,'--base',base,'--name',base+'-edit','--answer-delay','6',...flags)
}

it('preserves an independent painted layer and names a conflicting frame and level before publication',()=>studio((root,db)=>{
  produce(root,[852,853])
  const kept=paint(root,db,{name:'background',level:'Deck'})
  expect(fromPainting(db,'background').manual).toEqual([{frame:852,level:'Deck',affected:false}])
  expect(saved(db,'background-edit',kept.key).equals(kept.png)).toBe(true)
  const conflict=paint(root,db,{name:'retouch',level:'Shadows'})
  const bytes=digest(readFileSync(db))
  expect(()=>fromPainting(db,'retouch','--plan')).toThrow(/frame 852.*Shadows/)
  expect(digest(readFileSync(db))).toBe(bytes)
  expect(()=>fromPainting(db,'retouch')).toThrow(/frame 852.*Shadows/)
  const list=storage('info',db).revisions.map((s:{name:string})=>s.name)
  expect(list).toEqual(['background','background-edit','main','retouch'])
  expect(saved(db,'retouch',conflict.key).equals(conflict.png)).toBe(true)
  expect(storage('verify',db,'--name','main')).toMatchObject({generated:24,skipped:0})
}),180000)
