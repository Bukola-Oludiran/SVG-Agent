/** Append-only, transactional, content-addressed storage. A revision owns
 * only the paths it changed. A rollback also rolls back new data blocks. */
import {createRequire} from 'node:module'
import type {DatabaseSync as Database} from 'node:sqlite'
const {DatabaseSync}=createRequire(import.meta.url)('node:sqlite') as typeof import('node:sqlite')
import {closeSync,constants,lstatSync,openSync,readSync,statfsSync,unlinkSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {dirname} from 'node:path'
import {deflateRawSync,inflateRawSync} from 'node:zlib'
import {digest,revision,nameSchema,pathCheck,type Stored,type Snapshot,type Revision,type Tree} from './model.ts'

const ID=0x53564731, blockSize=1024*1024
const inflate=(b:Uint8Array,limit:number)=>inflateRawSync(b,{maxOutputLength:limit})
const encode=(data:Uint8Array)=>deflateRawSync(data,{level:4})
export function freeBytes(path:string){
  const s=statfsSync(path,{bigint:true})
  return Number(s.bavail*s.bsize)
}
export function requireSpace(dir:string,write:number,reserve:number){
  const free=freeBytes(dir)
  if(!Number.isSafeInteger(write)||write<0||!Number.isSafeInteger(reserve)||reserve<0||
    write+reserve>free)throw Error('Insufficient space. Need '+write+' bytes and a reserve of '+reserve+' bytes. Available '+free)
  return free
}
export function* chunks(file:string){
  const fd=openSync(file,constants.O_RDONLY|constants.O_NOFOLLOW)
  try {
    const data=Buffer.allocUnsafe(blockSize)
    for(;;){
      const n=readSync(fd,data,0,data.length,null)
      if(!n)break
      yield data.subarray(0,n)
    }
  } finally {closeSync(fd)}
}
export function fileDigest(file:string){
  const h=createHash('sha256')
  for(const b of chunks(file))h.update(b)
  return h.digest('hex')
}

export class Catalog {
  private db:Database
  private readonly reserve:number
  readonly file:string
  constructor(file:string,write=false,reserve=1024**3){
    this.reserve=reserve
    this.file=file
    const st=lstatSync(file,{throwIfNoEntry:false})
    if(st&&(!st.isFile()||st.nlink!==1))throw Error('Use a regular catalog file without additional links')
    if(!st&&!write)throw Error('Missing catalog '+file)
    if(write){
      requireSpace(dirname(file),65536,reserve)
      if(!st)closeSync(openSync(file,'wx',0o600))
    }
    const db=this.db=new DatabaseSync(file,{readOnly:!write,allowExtension:false})
    try{
      db.exec('PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=5000')
      if(!st){
        db.exec('PRAGMA page_size=16384; PRAGMA application_id='+ID+'; PRAGMA user_version=1;'+
          'CREATE TABLE revisions(name TEXT PRIMARY KEY, hash TEXT NOT NULL, body BLOB NOT NULL) WITHOUT ROWID;'+
          'CREATE TABLE blocks(hash TEXT PRIMARY KEY, compressed INTEGER NOT NULL, data BLOB NOT NULL) WITHOUT ROWID')
      } else if(db.prepare('PRAGMA application_id').get()?.application_id!==ID||
        db.prepare('PRAGMA user_version').get()?.user_version!==1)throw Error('Unknown catalog format')
      if(write)db.exec('PRAGMA synchronous=FULL; PRAGMA journal_mode=DELETE')
    } catch(e){db.close();if(!st)unlinkSync(file);throw e}
  }
  close(){this.db.close()}
  names(){return this.db.prepare('SELECT name FROM revisions ORDER BY name').all().map(r=>String(r.name))}
  size(){return lstatSync(this.file).size}
  async append(name:string,make:()=>Promise<Revision>){
    nameSchema.parse(name)
    const db=this.db
    db.exec('BEGIN IMMEDIATE')
    try{
      if(db.prepare('SELECT 1 FROM revisions WHERE name=?').get(name))throw Error('Choose a new revision name')
      const doc=revision.parse(await make())
      if(doc.name!==name)throw Error('Revision name changed')
      const raw=Buffer.from(JSON.stringify(doc))
      if(raw.length>128*blockSize)throw Error('Revision index exceeds 128 MiB')
      const body=encode(raw)
      requireSpace(dirname(this.file),body.length+32768,this.reserve)
      db.prepare('INSERT INTO revisions VALUES (?,?,?)').run(name,digest(raw),body)
      const snapshot=this.open(name)
      db.exec('COMMIT')
      return snapshot
    }catch(e){db.exec('ROLLBACK');throw e}
  }
  open(name:string):Snapshot{
    nameSchema.parse(name)
    const read=this.db.prepare('SELECT hash, body FROM revisions WHERE name=?')
    const seen=new Set<string>()
    const history:{doc:Revision,hash:string}[]=[]
    let key=name,expected:string|undefined
    for(;;){
      if(seen.has(key))throw Error('Invalid revision cycle')
      seen.add(key)
      const row=read.get(key)
      if(!row)throw Error('Missing revision '+key)
      const bytes=inflate(row.body as Uint8Array,128*blockSize)
      const hash=digest(bytes)
      if(hash!==row.hash||expected&&hash!==expected)throw Error('Damaged revision '+key)
      const doc=revision.parse(JSON.parse(bytes.toString()))
      if(doc.name!==key)throw Error('Unexpected revision name')
      history.push({doc,hash})
      if(!doc.base)break
      key=doc.base.name;expected=doc.base.hash
    }
    const tree:Tree=new Map()
    for(const {doc} of history.reverse()){
      const changed=new Set(doc.removed)
      for(const k of doc.removed)if(!tree.delete(k))throw Error('Unexpected deletion '+k)
      for(const [k,v] of doc.updates){
        if(changed.has(k))throw Error('Repeated operation on '+k)
        changed.add(k);tree.set(k,v)
      }
    }
    const head=history.at(-1)!
    pathCheck(head.doc.directories,tree.keys())
    if(!head.doc.source&&[...tree.values()].some(v=>'draw' in v))throw Error('Missing source backup')
    return {...head,tree}
  }
  store(input:Iterable<Uint8Array>):Stored{
    const h=createHash('sha256'),blocks:string[]=[]
    const put=this.db.prepare('INSERT INTO blocks VALUES (?,?,?)')
    let bytes=0
    for(const data of input)for(let i=0;i<data.length;i+=blockSize){
      const block=data.subarray(i,i+blockSize)
      h.update(block);bytes+=block.length
      const key=digest(block)
      blocks.push(key)
      const found=this.block(key)
      if(found)continue
      const zip=encode(block),compressed=zip.length<block.length
      const payload=compressed?zip:block
      requireSpace(dirname(this.file),payload.length+16384,this.reserve)
      put.run(key,Number(compressed),payload)
    }
    return {hash:h.digest('hex'),bytes,blocks}
  }
  private block(key:string){
    const b=this.db.prepare('SELECT compressed,data FROM blocks WHERE hash=?').get(key)
    if(!b)return
    const data=b.data as Uint8Array
    const plain=b.compressed?inflate(data,blockSize):Buffer.from(data)
    if(plain.length>blockSize||digest(plain)!==key)throw Error('Damaged data block '+key)
    return plain
  }
  read(ref:Stored,consume?:(part:Buffer)=>void){
    const h=createHash('sha256')
    let size=0
    for(const key of ref.blocks){
      const b=this.block(key)
      if(!b)throw Error('Missing data block '+key)
      if((size+=b.length)>ref.bytes)throw Error('Excess data')
      h.update(b);consume?.(b)
    }
    if(h.digest('hex')!==ref.hash||size!==ref.bytes)throw Error('Stored file failed verification')
  }
  bytes(ref:Stored,limit=16777216){
    if(ref.bytes>limit)throw Error('Oversized metadata file')
    const parts:Buffer[]=[]
    this.read(ref,p=>parts.push(p))
    return Buffer.concat(parts)
  }
}
