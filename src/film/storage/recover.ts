/** Recover a native SQLite rollback journal only on a private copy. This
 * command is part of the studio, independent of the saved scene renderer. */
import {chmodSync,lstatSync,readdirSync} from 'node:fs'
import {createRequire} from 'node:module'
import {join,resolve} from 'node:path'
import {parseArgs} from 'node:util'
import {z} from 'zod'
import {Catalog,chunks,fileDigest,requireSpace} from './catalog.ts'
import {createFile,stage} from './files.ts'

const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
export const usage='  recover FILE --out NEW_DIR [--reserve-mib 1024]    recover a copy after an interrupted save'

function identify(path:string){
  const s=lstatSync(path,{bigint:true,throwIfNoEntry:false})
  if(!s?.isFile()||s.nlink!==1n)throw Error('Expected a regular local file '+path)
  return {bytes:Number(s.size),id:[s.dev,s.ino,s.size,s.mtimeNs,s.ctimeNs].join('/')}
}

export async function recover(path:string,out:string,reserve:number){
  const file=resolve(path),journal=file+'-journal'
  const before=identify(file)
  if(!lstatSync(journal,{throwIfNoEntry:false}))throw Error('No rollback journal. Check the original with storage verify.')
  const log=identify(journal)
  function stable(){
    if(before.id!==identify(file).id||log.id!==identify(journal).id||
        ['-wal','-shm'].some(s=>lstatSync(file+s,{throwIfNoEntry:false})))
      throw Error('Catalog changed. Stop active writers before recovery.')
  }
  stable()
  const revisions:{name:string;hash:string;files:number;checked:number;skipped:number}[]=[]
  await stage(out,[],before.bytes+2*log.bytes+131072,reserve,async root=>{
    const target=join(root!,'Take.sqlite')
    for(const suffix of ['','-journal']){
      createFile(target+suffix,false,push=>{
        let first=true
        for(const b of chunks(file+suffix)){
          if(first&&!suffix&&(b.length<100||b.toString('ascii',0,16)!=='SQLite format 3\0'||
            b.readUInt16BE(18)!==0x0101||b.readUInt32BE(60)!==1||b.toString('ascii',68,72)!=='SVG1'))
            throw Error('Expected a version 1 SVG Agent rollback catalog')
          first=false
          requireSpace(root!,b.length,reserve)
          push(b)
        }
        if(first)throw Error('Empty catalog or journal')
      })
      chmodSync(target+suffix,0o600)
      if(fileDigest(file+suffix)!==fileDigest(target+suffix))throw Error('Unstable recovery input')
    }
    stable()
    // Let SQLite apply the journal. Never try to replay individual pages.
    const db=new Catalog(target,true,reserve)
    try{
      for(const name of db.names()){
        const s=db.open(name)
        if(s.doc.source)db.read(s.doc.source)
        let checked=0
        for(const entry of s.tree.values())if('blocks' in entry){db.read(entry);checked++}
        revisions.push({name,hash:s.hash,files:s.tree.size,checked,skipped:s.tree.size-checked})
      }
      if(!revisions.length)throw Error('No committed revision to recover')
    }finally{db.close()}
    const verify=new DatabaseSync(target,{readOnly:true,allowExtension:false})
    try{
      verify.exec('PRAGMA trusted_schema=OFF')
      const rows=verify.prepare('PRAGMA integrity_check').all()
      if(rows.length!==1||rows[0]?.integrity_check!=='ok')throw Error('SQLite integrity check failed')
    }finally{verify.close()}
    if(readdirSync(root!).length!==1)throw Error('SQLite left an unresolved journal on the copy')
    stable()
  })
  return {file:join(out,'Take.sqlite'),revisions}
}

export async function recoveryCommand(args:string[]){
  if(args.includes('--help')){console.log(usage);return}
  const {values,positionals}=parseArgs({args,allowPositionals:true,options:{out:{type:'string'},'reserve-mib':{type:'string'}}})
  if(positionals.length!==1||!values.out)throw Error(usage)
  const reserve=z.coerce.number().int().min(0).max(2**30).parse(values['reserve-mib']??1024)*2**20
  console.log(JSON.stringify(await recover(positionals[0]!,values.out,reserve),null,2))
}
