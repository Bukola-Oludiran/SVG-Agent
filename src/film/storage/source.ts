import {readFileSync,existsSync,realpathSync,statSync} from 'node:fs'
import {join,dirname,relative,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {z} from 'zod'
import {pathCheck,keySchema} from './model.ts'
import {createFile,stage} from './files.ts'

const root=fileURLToPath(new URL('../../../',import.meta.url))
const format=z.object({node:z.string(),platform:z.string(),arch:z.string(),zlib:z.string(),
  files:z.array(z.tuple([keySchema,z.string()]))}).strict()

/** Capture the import closure once per engine version. Do not load plugins,
 * code, module roots or import paths from an archive being restored. */
export async function bundle(){
  const ts=await import('typescript')
  const files=new Map<string,string>()
  function add(path:string){
    const key=keySchema.parse(relative(root,path))
    if(files.has(key))return
    if(realpathSync(path)!==resolve(path))throw Error('Unexpected source link '+key)
    const data=readFileSync(path,'utf8')
    files.set(key,data)
    if(!/\.[cm]?ts$/.test(path))return
    for(const ref of ts.preProcessFile(data,true,true).importedFiles){
      const id=ref.fileName
      if(!id.startsWith('.'))continue
      const p=resolve(dirname(path),id)
      const dep=[p,p+'.ts',p+'.mts',join(p,'index.ts'),p.replace(/\.js$/,'.ts')]
        .find(x=>existsSync(x)&&statSync(x).isFile())
      if(!dep)throw Error('Missing local source '+id+' in '+key)
      add(dep)
    }
  }
  for(const f of ['package.json','package-lock.json','tsconfig.json','scripts/storage.mts',
    'src/film/storage/worker.mts','examples/life/storage.mts','examples/life/return/render.mts',
    'examples/life/return/movie.py','examples/life/return/xsheet.py','examples/life/return/compact.mts',
    'examples/life/below/foley.py','examples/life/below/captions.py','examples/life/below/cue-strip.py',
    'examples/life/below/tsconfig.json','examples/life/below/README.md',
    'examples/life/below/preview.mts','src/tools/below-cli.ts','examples/life/umbra/README.md','examples/life/umbra/foley.py','examples/life/umbra/captions.py',
    'examples/life/umbra/tsconfig.json','examples/life/umbra/study.mts','src/tools/umbra-cli.ts',
    'examples/life/farewell/foley.py','examples/life/farewell/captions.py','examples/life/farewell/soundstage.py',
    'examples/life/farewell/README.md','examples/life/farewell/recordings.mts','examples/life/farewell/check.mts','examples/life/farewell/tsconfig.json',
    'examples/life/lantern/foley.py','examples/life/lantern/weigh.mts','examples/life/lantern/weigh.py',
    'examples/life/lantern/README.md','docs/COMPACT-TAKES.md',
    'examples/life/lantern/captions.py','examples/life/lantern/effort.mts',
    'examples/life/lantern/drawing.mts','examples/life/lantern/audit.mts','examples/life/lantern/tsconfig.json',
    'examples/life/station/transit.mts','examples/life/station/xsheet.py','examples/life/station/foley.py','examples/life/station/finish.py',
    'examples/life/station/audit.mts','examples/life/station/study.mts','examples/life/station/study.py','examples/life/station/tsconfig.json'])add(join(root,f))
  return Buffer.from(JSON.stringify({node:process.versions.node,platform:process.platform,arch:process.arch,
    zlib:process.versions.zlib,files:[...files].sort(([a],[b])=>a<b?-1:a>b?1:0)}))
}

type Archive={data:Buffer,media:Map<string,Buffer>}
export async function exportSource(source:Buffer|Archive,out:string,reserve:number){
  const {data,media}=Buffer.isBuffer(source)?{data:source,media:new Map<string,Buffer>()}:source
  const {files,...runtime}=format.parse(JSON.parse(data.toString()))
  const entries=[...files,...media]
  const bytes=[...media.values()].reduce((size,b)=>size+b.length,data.length)
  const dirs=new Set<string>()
  for(const [key] of entries){
    const parts=key.split('/').slice(0,-1)
    while(parts.length){dirs.add(parts.join('/'));parts.pop()}
  }
  pathCheck([...dirs],entries.map(([p])=>p))
  await stage(out,[...dirs],bytes+entries.length*4096,reserve,async dir=>{
    for(const [key,text] of entries)createFile(join(dir!,key),false,write=>write(Buffer.from(text)))
  })
  return {out,files:entries.length,...runtime}
}
