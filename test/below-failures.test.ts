import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {expect,it} from 'vitest'
import {Catalog} from '../src/film/storage/catalog'
import {bundle} from '../src/film/storage/source'
import {retake} from '../src/film/storage/retake'
import {celPath} from '../src/film/storage/below-plan'
import {delta,digest,type Request,type Tree} from '../src/film/storage/model'
import {drawing} from '../examples/life/below/drawing.mts'

const take={performance:'film',answerDelay:0} as const
const edit={base:'main',name:'late',answerDelay:6,jobs:1}
type Cut='clean'|'foreign'|'camera'|'sound'|'generator'

async function fixture(db:Catalog,fault:Cut){
  return db.append('main',async()=>{
    const tree:Tree=new Map()
    const store=(obj:object)=>db.store([Buffer.from(JSON.stringify(obj)+'\n')])
    tree.set('Take.json',store(take))
    addFrame(tree,852).forEach((record,path)=>tree.set(path,store(record)))
    const row=addFrame(tree,853)
    faultIn(row,tree,fault)
    row.forEach((record,path)=>tree.set(path,store(record)))
    if(fault==='sound')tree.set('glass/inputs/Zephyr.wav',store({missing:true}))
    const source=db.store([fault==='foreign'?Buffer.from('changed'):await bundle()])
    return delta('main',['glass','glass/inputs','glass/records'],tree,undefined,source)
  })
}

function addFrame(tree:Tree,t:number){
  const draw:Request={view:'glass',scene:'below',take,t,pixel:320}
  const {record}=drawing(t,take).render(320,320,(level,data)=>{
    tree.set(celPath(t,level),{draw,level,hash:digest(data),bytes:data.length})
  })
  return new Map([['glass/records/0'+t+'.json',record]])
}

function faultIn(rows:ReturnType<typeof addFrame>,tree:Tree,fault:Cut){
  if(fault==='camera')rows.get('glass/records/0853.json')!.shared=digest('foreign camera')
  if(fault==='generator'){
    const ref=tree.get(celPath(853,'Shadows'))!
    if('draw' in ref)ref.draw.take={performance:'film',answerDelay:76}
  }
}

async function fails(fault:Cut,reason:RegExp){
  const root=mkdtempSync(join(tmpdir(),'below-rollback-'))
  const db=new Catalog(join(root,'take.sqlite'),true,0)
  try{
    const before=await fixture(db,fault)
    const bytes=db.size()
    await expect(retake(db,edit)).rejects.toThrow(reason)
    expect(db.names()).toEqual(['main'])
    expect(db.open('main').hash).toBe(before.hash)
    expect(db.size()).toBe(bytes)
  }finally{db.close();rmSync(root,{recursive:true,force:true})}
}

it('refuses an incompatible source archive and an incomplete sound take',async()=>{
  await fails('foreign',/engine saved/)
  await fails('sound',/Effects.vtt/)
},45000)

it('rolls back a failure after the first worker has written its new exposure',async()=>{
  await fails('camera',/camera.*853/)
},60000)

it('rejects invalid saved generators even when their expected image hashes match',async()=>{
  await fails('generator',/generated drawing.*0853/)
},40000)

it('rejects a duplicate name, a no-op and unsupported delays without appending a take',async()=>{
  const root=mkdtempSync(join(tmpdir(),'below-names-'))
  const db=new Catalog(join(root,'take.sqlite'),true,0)
  try{
    const before=await fixture(db,'clean')
    const bytes=db.size()
    await expect(retake(db,{...edit,name:'main'})).rejects.toThrow(/name/)
    await expect(retake(db,{...edit,answerDelay:0})).rejects.toThrow(/unchanged/)
    for(const delay of [-1,3.5,13])await expect(retake(db,{...edit,answerDelay:delay})).rejects.toThrow()
    expect(db.names()).toEqual(['main'])
    expect(db.open('main').hash).toBe(before.hash)
    expect(db.size()).toBe(bytes)
  }finally{db.close();rmSync(root,{recursive:true,force:true})}
},60000)

import {preview} from '../examples/life/below/preview.mts'
import {existsSync} from 'node:fs'
import {vi} from 'vitest'
async function damaged(file:string){
  const db=new Catalog(file,true,0)
  try{await fixture(db,'generator')}finally{db.close()}
}

it('stops a preview when the selected layer has an invalid generation request',async()=>{
  const root=mkdtempSync(join(tmpdir(),'below-damaged-'))
  try{
    const file=join(root,'take.sqlite'),out=join(root,'preview')
    await damaged(file)
    vi.stubEnv('PATH',root) // A bad sheet must fail before an encoder is needed.
    const print=preview(file,'main',{out,first:852,last:853,width:320})
    await expect(print).rejects.toThrow(/generated drawing.*0853/)
    expect(existsSync(out)).toBe(false)
  }finally{vi.unstubAllEnvs();rmSync(root,{recursive:true,force:true})}
},60000)
