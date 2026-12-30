/** Render an inclusive range of zero-based drawings. The saved exposure
 * numbers start at 0001 to match the OpenToonz Xsheet. Run from the root
 *   node --import tsx examples/life/turn/render.mts out 0 479 1 3840 --levels
 * Use --pipe for a PNG movie stream and no folder of full size prints. */
import {existsSync,mkdirSync,writeFileSync,linkSync,unlinkSync,readFileSync,lstatSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {spawnSync} from 'node:child_process'
import {once} from 'node:events'
import {createHash,randomUUID} from 'node:crypto'
import {join,resolve,relative} from 'node:path'
import {Resvg} from '@resvg/resvg-js'
import {frame} from './scene.mts'
import {fps,frames,direction} from './performance.mts'
const [dest,first='0',end=String(frames-1),step='1',size='1920',...flags]=process.argv.slice(2)
const from=+first,last=+end,stride=+step,width=+size
if(!dest||![from,last,stride,width].every(Number.isSafeInteger)||from<0||last<from||last>=frames||stride<1||stride>frames||
    width<320||width>7680||width%16!==0||flags.some(k=>!['--levels','--svg','--resume','--pipe'].includes(k)))
  throw Error('Expected output folder, first frame, last frame, step, width, and optional --levels --svg --resume --pipe')
const root=resolve(dest)
const movie=join(root,'Prints'),ot=join(root,'OpenToonz','inputs'),sources=join(root,'Drawings')
const saved=join(root,'Records')
const levels=flags.includes('--levels'),store=flags.includes('--svg')
const pipe=flags.includes('--pipe'),resume=flags.includes('--resume')
if(pipe&&resume)throw Error('Use --resume for file sequences only. A pipe needs every exposure.')
if(pipe&&process.stdout.isTTY)throw Error('Direct --pipe to ffmpeg or a PNG file.')
const levelNames=['Observatory','Oru','Ama','Air'] as const
const batch=width>3840?3:6
// Resvg allocates native image buffers. Close the child process regularly
// to bound peak memory even on machines with a small swap allowance.
if(last-from>=batch*stride){
  const script=fileURLToPath(import.meta.url)
  for(let k=from;k<=last;k+=batch*stride){
    const stop=Math.min(last,k+stride*(batch-1))
    const p=spawnSync(process.execPath,[...process.execArgv,script,root,String(k),String(stop),step,size,...flags],{stdio:'inherit'})
    if(p.error)throw p.error
    if(p.status!==0)throw Error('Stopped at batch starting at exposure '+(k+1)+'.')
  }
}else{
  for(const d of [saved,...pipe?[]:[movie],...levels?[ot]:[],...store?[sources]:[]])mkdirSync(d,{recursive:true})
  for(let k=from;k<=last;k+=stride)await expose(k)
}
type Bytes=string|Uint8Array
function digest(bytes:Bytes){return createHash('sha256').update(bytes).digest('hex')}
function save(path:string,bytes:Bytes){
  if(resume&&existsSync(path)){
    if(!lstatSync(path).isFile()||digest(readFileSync(path))!==digest(bytes))
      throw Error('The existing drawing differs. Choose a new folder. '+path)
    return
  }
  // Link only complete files into the sequence. A failed write cannot
  // leave a zero-length exposure or replace an existing file.
  const pending=path+'.'+randomUUID()+'.part'
  try{writeFileSync(pending,bytes,{flag:'wx'});linkSync(pending,path)}
  finally{if(existsSync(pending))unlinkSync(pending)}
}
function png(svg:string,width:number){
  const pic=new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:width}}).render()
  if(pic.width!==width||pic.height!==width*9/16)throw Error('Wrong film gate')
  return pic.asPng()
}
async function expose(k:number){
  const begin=performance.now(),time=k/fps,n=String(k+1).padStart(4,'0')
  const file=join(movie,n+'.png'),record=join(saved,n+'.json'),svg=join(sources,n+'.svg')
  const level=(key:string)=>join(ot,key+'.'+n+'.png')
  const outputs=[...pipe?[]:[file],...store?[svg]:[],...levels?levelNames.map(level):[]]
  const exists=existsSync(record)
  if(!resume&&[record,...outputs].some(p=>existsSync(p)))throw Error('Exposure exists. Choose a new folder or --resume.')
  if(resume&&exists){
    if(!lstatSync(record).isFile())throw Error('Invalid frame record '+record)
    const meta=JSON.parse(readFileSync(record,'utf8'))
    if(meta.frame!==k+1||meta.width!==width||meta.levels!==levels||meta.svg!==store||meta.pipe||!meta.files)
      throw Error('Use the original render options or a fresh folder.')
    if(outputs.every(p=>existsSync(p)&&lstatSync(p).isFile()&&meta.files[relative(root,p)]===digest(readFileSync(p)))){
      console.error(n,'verified')
      return
    }
  }
  const q=frame(time)
  const ids=[...q.svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  if(new Set(ids).size!==ids.length)throw Error('Duplicate SVG definition')
  const files:Record<string,string>={}
  function put(path:string,data:Bytes){
    files[relative(root,path)]=digest(data)
    save(path,data)
  }
  if(store)put(svg,q.svg)
  if(levels){
    const layers=q.levels()
    for(const key of levelNames)put(level(key),png(layers[key],1920))
  }
  const pic=png(q.svg,width)
  if(pipe){
    if(!process.stdout.write(pic))await once(process.stdout,'drain')
  }else put(file,pic)
  const meta={frame:k+1,time,quality:'detailed',pass:'color',width,levels,svg:store,pipe,files,...q.info,
    motion:{oru:direction('oru',time),ama:direction('ama',time)}}
  save(record,JSON.stringify(meta)+'\n')
  console.error(n,Math.round(performance.now()-begin),'ms')
}
