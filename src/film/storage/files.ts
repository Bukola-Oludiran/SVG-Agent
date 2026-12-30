import {mkdirSync,lstatSync,realpathSync,readdirSync,renameSync,rmSync,mkdtempSync,openSync,closeSync,writeSync} from 'node:fs'
import {dirname,resolve,join,sep} from 'node:path'
import {requireSpace} from './catalog.ts'
import {keySchema,pathCheck} from './model.ts'

export function inventory(path:string){
  if(!lstatSync(path).isDirectory())throw Error('Input must be a local project directory')
  const root=realpathSync(path),dirs:string[]=[]
  const files=new Map<string,{bytes:number;exec:boolean;stamp:string}>()
  function scan(dir:string){
    for(const name of readdirSync(join(root,dir)).sort()){
      const key=keySchema.parse(dir?dir+'/'+name:name)
      const st=lstatSync(join(root,key),{bigint:true})
      if(st.isDirectory()){dirs.push(key);scan(key)}
      else if(st.isFile())files.set(key,{bytes:Number(st.size),exec:Boolean(st.mode&0o111n),
        stamp:[st.dev,st.ino,st.size,st.ctimeNs,st.mtimeNs,st.mode].join(':')})
      else throw Error('No symlinks or special files in a project: '+key)
    }
  }
  scan('')
  pathCheck(dirs,files.keys())
  function unchanged(){
    const next=inventory(root)
    if(JSON.stringify(next.dirs)!==JSON.stringify(dirs)||files.size!==next.files.size||
       [...files].some(([k,f])=>next.files.get(k)?.stamp!==f.stamp))throw Error('Project changed while saving')
  }
  return {root,dirs,files,unchanged}
}
export function separate(input:string,catalog:string){
  const root=realpathSync(input)
  const dbDir=realpathSync(dirname(resolve(catalog)))
  if(root===dbDir||dbDir.startsWith(root+sep))throw Error('Place the catalog outside the project')
}

export function createFile(path:string,exec:boolean,write:(push:(data:Buffer)=>void)=>void){
  const fd=openSync(path,'wx',exec?0o755:0o644)
  try{
    write(data=>{
      let i=0
      while(i<data.length){
        const n=writeSync(fd,data,i,data.length-i)
        if(!n)throw Error('Incomplete write '+path)
        i+=n
      }
    })
  }finally{closeSync(fd)}
}

/** Build next to a new destination. Never reuse an existing drawing folder. */
export async function stage(out:string|undefined,dirs:string[],need:number,reserve:number,
                             fn:(root?:string)=>Promise<void>){
  if(!out)return fn()
  const dest=resolve(out),parent=dirname(dest)
  if(lstatSync(dest,{throwIfNoEntry:false}))throw Error('Use a new output directory')
  requireSpace(parent,need,reserve)
  const tmp=mkdtempSync(join(parent,'.svg-restore-'))
  try{
    for(const dir of dirs)mkdirSync(join(tmp,dir),{recursive:true})
    await fn(tmp)
    if(lstatSync(dest,{throwIfNoEntry:false}))throw Error('Destination appeared during export')
    renameSync(tmp,dest)
  }catch(e){
    rmSync(tmp,{recursive:true,force:true})
    throw e
  }
}
