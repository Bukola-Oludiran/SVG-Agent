/** Render in bounded batches. One vector exposure gives both the
 * full-resolution frame and the four matching OpenToonz columns. */
import {once} from 'node:events'
import {existsSync,mkdirSync,lstatSync,statfsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Resvg} from '@resvg/resvg-js'
import {frames} from './score.mts'
import {doc} from './ink.mts'
import {layers,type Take} from './scene.mts'
const [out,shot,from,to,pixels,cels,speed,...args]=process.argv.slice(2)
if(!out||!shot||!['film','wide','hands'].includes(shot))throw Error('Use directory, film|wide|hands, first, last, width, column width or 0, samples per frame.')
const start=Number(from),end=Number(to),width=Number(pixels),level=Number(cels),samples=Number(speed)
if(![start,end,width,level,samples].every(Number.isInteger)||start<1||start>end||end>frames||width%16||width<320||width>7680||
   level%32||level<0||level>3840||![1,2].includes(samples)||samples>1&&(end>=frames||level))
  throw Error('Check sample range, level width and frame width')
const path=(...rest:string[])=>join(out,...rest)
const numbers=(i:number)=>String(i).padStart(4,'0')
const quiet=args.includes('--levels-only')
const preview=args.includes('--indexed')?(await import('./indexed.mts')).indexed:undefined
const requested=args.find(k=>k.startsWith('--pick='))?.slice(7).split(',').map(Number)
if(requested&&(!quiet||!level||samples!==1||requested.some(k=>!Number.isInteger(k)||k<start||k>end)))
  throw Error('Use --pick=1,25,... for whole exposures in a level export.')
if(level)mkdirSync(path('OpenToonz','inputs'),{recursive:true})
mkdirSync(path('Records'),{recursive:true})
const save=(p:string,b:Buffer|string)=>{
  if(existsSync(p)){
    if(lstatSync(p).isFile()&&readFileSync(p).equals(Buffer.from(b)))return
    throw Error('Existing drawing differs at '+p)
  }
  const next=p+'.'+process.pid+'.part'
  writeFileSync(next,b,{flag:'wx'})
  renameSync(next,p)
}
const raster=(svg:string,w:number)=>new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:w}}).render()
function settings(t:number):Take{
  if(shot==='wide')return {lens:'coda',azimuth:11,elevation:4.37,density:436}
  if(shot==='hands'){
    if(t<190||t>404)throw Error('Use the socket camera only during docking and withdrawal')
    return {lens:'socket',density:1110}
  }
  return {}
}
async function one(t:number){
  const started=Date.now(),d=statfsSync(path())
  const free=Math.floor(d.bavail*d.bsize/2**20)
  if(free<75)throw Error('Low disk space. Resume on a larger volume.')
  const n=numbers(Math.round((t-1)*samples)+1)
  const q=layers(t,{...settings(t),quality:'detailed',pass:'color'})
  const {frame,scene,triangles,actor,machine,top,set,defs}=q
  const whole=doc(defs+set+machine+actor+top)
  const ids=[...whole.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  const references=[...whole.matchAll(/url\(#([^)]+)\)/g)].map(m=>m[1])
  if(new Set(ids).size!==ids.length||references.some(id=>!ids.includes(id))||/\b(NaN|Infinity|undefined)\b/.test(whole))
    throw Error('Check vector references and coordinates on frame '+t)
  if(level){
    for(const [name,art] of Object.entries({Workshop:set,Clock:machine,Ama:actor,Light:top})){
      const file=path('OpenToonz','inputs',name+'.'+n+'.png')
      const im=raster(doc(defs+art),level)
      const png=preview?preview(name,im):im.asPng()
      save(file,png)
    }
  }
  const {drive,fit,grip}=scene
  const data={frame:t,lens:frame.lens,width,level,triangles,pass:scene.job.pass,quality:scene.job.quality,
    digest:createHash('sha256').update(whole).digest('hex'),angle:drive.angle,drum:drive.drum,teeth:drive.teeth,
    depth:drive.depth,clearance:drive.depth>0?fit.clearance:null,grip:grip.right.contacts.length,
    left:scene.left.report,right:scene.right.report}
  save(path('Records',n+'.json'),JSON.stringify(data)+'\n')
  if(!quiet){
    const film=raster(whole,width)
    const pixels=film.pixels
    if(pixels.length!==width*(width*9/16)*4)throw Error('Invalid pixel stream')
    if(!process.stdout.write(pixels))await once(process.stdout,'drain')
  }
  console.error(t,frame.lens,triangles,'triangles',Date.now()-started,'ms',Math.round(process.memoryUsage().rss/2**20),'MiB RAM',free,'MiB free')
}
for(let frame=start;frame<end+1;frame+=1/samples){
  if(requested&&!requested.includes(frame))continue
  await one(frame)
  global.gc?.()
}
