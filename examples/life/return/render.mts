/** Draw rows independently so a retake or an interrupted render can be
 * checked against its original drawings. Stdout is an opaque RGBA pipe. */
import {mkdirSync,existsSync,lstatSync,statfsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {once} from 'node:events'
import {join} from 'node:path'
import {drawing} from './drawing.mts'
import {drawing as station,limit} from '../station/drawing.mts'
import {drawing as below} from '../below/drawing.mts'
import {takeSchema as glass,range as bird} from '../below/score.mts'
import {drawing as umbra} from '../umbra/drawing.mts'
import {takeSchema as shadow,range as reel} from '../umbra/score.mts'
import {cameras} from '../../../src/film/storage/model.ts'
import {drawing as farewell} from '../farewell/drawing.mts'
import {takeSchema as signal,limit as signalLimit,range as signalRun} from '../farewell/score.mts'
import {drawing as lantern} from '../lantern/drawing.mts'
import {takeSchema as lamp,limit as lampLimit,range as lanternRun} from '../lantern/score.mts'
import {takeSchema as stationTake} from '../station/score.mts'
import {takeSchema} from './score.mts'

const [directory,name,a,b,w,h,mode]=process.argv.slice(2)
if(mode && mode!=='compact' && mode!=='index')throw Error('Unknown storage mode '+mode)
const compact=mode==='compact'||mode==='index'
const first=Number(a),last=Number(b),width=Number(w),pixel=Number(h)
const bounds:Record<string,number>={lamp:lanternRun.end,main:1110,signal:signalRun.end,shadow:reel.end,glass:bird.end}
if(!directory||![first,last,width,pixel].every(Number.isInteger)||first<1||last<first||last>(bounds[name??'']??240)||
   width<320||width>7680||width%32||pixel<0||pixel>3840||pixel%32)
  throw Error('Use take folder, camera, first and last rows, output width and cel width (zero for no cels)')
const view=cameras.parse(name)
const root=join(directory,view),inputs=join(root,'inputs')
const input:unknown=JSON.parse(readFileSync(join(directory,'Take.json'),'utf8'))
function fixedCamera(camera:'glass'|'shadow'|'signal'|'lamp'){
  if(camera==='glass'){
    const take=glass.parse(input)
    return (t:number)=>below(t,take)
  }
  if(camera==='shadow'){
    const take=shadow.parse(input)
    return (t:number)=>umbra(t,take)
  }
  if(camera==='signal'){
    const take=signal.parse(input)
    if(last>signalLimit(take))throw Error('Frame outside this performance')
    return (t:number)=>farewell(t,take)
  }
  const take=lamp.parse(input)
  if(last>lampLimit(take))throw Error('Frame outside this performance')
  return (t:number)=>lantern(t,take)
}

const make=(()=>{
  if(view==='glass'||view==='shadow'||view==='signal'||view==='lamp')return fixedCamera(view)
  if(view==='main'){
    const take=stationTake.parse(input)
    if(last>limit(take))throw Error('Frame outside this performance')
    return (t:number)=>station(t,take)
  }
  const take=takeSchema.parse(input)
  return (t:number)=>drawing(t,take,view)
})()
mkdirSync(join(root,'records'),{recursive:true})
if(pixel&&!compact)mkdirSync(inputs,{recursive:true})
function save(path:string,data:Buffer|string){
  if(existsSync(path)){
    if(lstatSync(path).isFile()&&readFileSync(path).equals(Buffer.from(data)))return
    throw Error('Use a new take for changed drawings '+path)
  }
  const tmp=path+'.'+process.pid+'.part'
  writeFileSync(tmp,data,{flag:'wx'})
  renameSync(tmp,path)
}
async function emit(t:number){
  const start=Date.now(),stat=statfsSync(root),free=Math.floor(stat.bavail*stat.bsize/2**20)
  if(free<(compact?1024:400))throw Error('Low space on the destination volume')
  const n=String(t).padStart(4,'0')
  const celBytes:Record<string,number>={}
  const {record,raw}=make(t).render(width,pixel,(key,png)=>{
    celBytes[key]=png.length
    if(!compact)save(join(inputs,key+'.'+n+'.png'),png)
  })
  save(join(root,'records',n+'.json'),JSON.stringify(mode==='index'?{...record,celBytes}:record)+'\n')
  if(!process.stdout.write(raw))await once(process.stdout,'drain')
  console.error(n,view,record.cast.map(c=>c.who).join('/'),Date.now()-start,'ms',Math.round(process.memoryUsage().rss/2**20),'MiB',free,'MiB free')
}
for(let t=first;t<=last;t++){await emit(t);global.gc?.()}
