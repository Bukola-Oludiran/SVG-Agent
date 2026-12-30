import {it,expect} from 'vitest'
import {existsSync,mkdtempSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Catalog,fileDigest} from '../src/film/storage/catalog.ts'
import {delta} from '../src/film/storage/model.ts'
import {recover} from '../src/film/storage/recover.ts'

it('rolls back a stopped writer in a new directory and never opens the original for writing',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'svg-stopped-'))
  const file=join(dir,'stopped.db'),out=join(dir,'out')
  try{
    const db=new Catalog(file,true,0)
    let hash:string
    try{
      const a=await db.append('before',async()=>delta('before',[],new Map([['keep',db.store([Buffer.from('saved')])]])))
      hash=a.hash
    }finally{db.close()}
    await expect(recover(file,out,0)).rejects.toThrow(/No rollback journal/)
    const child=spawnSync(process.execPath,['--import','tsx','--input-type=module','-e',[
      "import {randomBytes} from 'node:crypto'",
      "import {Catalog} from './src/film/storage/catalog.ts'",
      'const db=new Catalog(process.argv[1],true,0)',
      "await db.append('unfinished',async()=>{",
      '  for(let n=0;n<5;n++)db.store([randomBytes(1024*1024)])',
      '  process.exit(68)',
      '})'
    ].join('\n'),file],{env:{...process.env,TSX_DISABLE_CACHE:'1'}})
    expect(child.status,child.stderr.toString()).toBe(68)
    const stamps=()=>[fileDigest(file),fileDigest(file+'-journal')]
    const before=stamps()
    await expect(recover(file,out,Number.MAX_SAFE_INTEGER)).rejects.toThrow(/Insufficient space/)
    expect(existsSync(out)).toBe(false)
    const r=await recover(file,out,0)
    expect(r.revisions).toEqual([{name:'before',hash,files:1,checked:1,skipped:0}])
    expect(stamps()).toEqual(before)
    expect(readdirSync(out)).toEqual(['Take.sqlite'])
    const next=new Catalog(r.file)
    try{expect(next.names()).toEqual(['before']);expect(next.open('before').hash).toBe(hash)}
    finally{next.close()}
    await expect(recover(file,out,0)).rejects.toThrow(/new output/)
  }finally{rmSync(dir,{recursive:true,force:true})}
},90000)

it('refuses other databases and linked sidecars without publishing a copy',async()=>{
  const dir=mkdtempSync(join(tmpdir(),'svg-invalid-'))
  try{
    const path=join(dir,'other'),out=join(dir,'out')
    writeFileSync(path,'unrelated');writeFileSync(path+'-journal','journal')
    await expect(recover(path,out,0)).rejects.toThrow(/version 1/)
    const linked=join(dir,'linked')
    writeFileSync(linked,'file')
    symlinkSync(path,linked+'-journal')
    await expect(recover(linked,out,0)).rejects.toThrow(/regular local file/)
    expect(existsSync(out)).toBe(false)
  }finally{rmSync(dir,{recursive:true,force:true})}
})
