import {readFileSync,mkdtempSync,rmSync,mkdirSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {expect,it} from 'vitest'
import {execFileSync} from 'node:child_process'
import {preview} from '../examples/life/below/preview.mts'
import {glassRecord} from '../src/film/storage/layout.ts'
import {drawing} from '../examples/life/below/drawing.mts'
import {Catalog} from '../src/film/storage/catalog.ts'
import {save} from '../src/film/storage/save.ts'
import {celPath} from '../src/film/storage/below-plan.ts'
import {fileDigest} from '../src/film/storage/catalog.ts'

function printScene(root:string){
  const dir=join(root,'base'),records=join(dir,'glass','records')
  mkdirSync(records,{recursive:true})
  writeFileSync(join(dir,'Take.json'),'{"answerDelay":6}')
  for(const t of [851,852]){
    const source=drawing(t,{answerDelay:6})
    const celBytes:Record<string,number>={}
    const {record}=source.render(320,320,(k,png)=>{celBytes[k]=png.length})
    const row={...record,celBytes}
    glassRecord.parse(row)
    writeFileSync(join(records,'0'+t+'.json'),JSON.stringify(row))
  }
  return dir
}

async function paint(root:string,file:string){
  const db=new Catalog(file,true,0)
  try{
    await save(db,{name:'late',jobs:1,input:printScene(root),scene:'below',virtual:true})
    const input=join(root,'brush')
    mkdirSync(join(input,'glass','inputs'),{recursive:true})
    const paint=drawing(1800,{}).png('Sky',320)
    writeFileSync(join(input,celPath(852,'Light')),paint)
    await save(db,{name:'sky',jobs:1,input,base:'late',overlay:true,scene:'files'})
  }finally{db.close()}
}

it('streams one selected revision from the catalog with any painted cels at their correct depth',async()=>{
  const root=mkdtempSync(join(tmpdir(),'below-player-'))
  try{
    const db=join(root,'Take.sqlite')
    await paint(root,db)
    const old=fileDigest(db)
    const span={first:851,last:852,width:320}
    await preview(db,'late',{...span,out:join(root,'a')})
    await preview(db,'sky',{...span,out:join(root,'b')})
    compare(root)
    expect(fileDigest(db)).toBe(old)
    await expect(preview(db,'sky',{...span,out:join(root,'a')})).rejects.toThrow(/new output/)
    await expect(preview(db,'sky',{...span,last:853,out:join(root,'c')})).rejects.toThrow(/853/)
    expect(readdirSync(root)).not.toContain('c')
  }finally{rmSync(root,{recursive:true,force:true})}
},90000)

function compare(root:string){
  const read=(n:string)=>JSON.parse(readFileSync(join(root,n,'Preview.json'),'utf8'))
  const a=read('a'),b=read('b')
  expect(a).toMatchObject({first:851,last:852,width:320,name:'late',effects:false})
  expect(a.frames[0].rgba).toBe(b.frames[0].rgba)
  expect(a.frames[1].rgba).not.toBe(b.frames[1].rgba)
  expect(b.frames[1].manual).toEqual(['Light'])
  const video=join(root,'b','Preview.mp4')
  const info=execFileSync('ffprobe',['-v','error','-show_streams','-of','json',video],{encoding:'utf8'})
  expect(JSON.parse(info).streams[0].nb_frames).toBe('2')
}
