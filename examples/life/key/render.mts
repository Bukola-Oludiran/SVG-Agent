/** Stream original SVG drawings straight into the encoder. Keep only
 * requested cels, the visibility report and the selected hero prints. */
import {Resvg} from '@resvg/resvg-js'
import {once} from 'node:events'
import {existsSync,mkdirSync,lstatSync,statfsSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {join} from 'node:path'
import {frame,lens,type Shot} from './scene.mts'
import {frames,response} from './score.mts'

const [dir,view,start,stop,res,...flags]=process.argv.slice(2)
if(!dir||!view||!['wide','hands','film'].includes(view))throw Error('Use folder, wide|hands|film, first, last and even width.')
const shot=view as Shot
const first=Number(start),last=Number(stop),width=Number(res)
if(![first,last,width].every(Number.isInteger)||first<1||last>frames||last<first||width<320||width>7680||width%16)
  throw Error('Check the frame range and the 16:9 width.')
const pipe=flags.includes('--pipe'),levels=flags.includes('--levels'),print=flags.includes('--prints')
const forCut=flags.includes('--edit'),half=flags.includes('--half')
if(half&&levels)throw Error('Use whole exposures for the OpenToonz sheet.')
const path=(...names:string[])=>join(dir,...names)
const panels=shot==='film'?'Film':shot==='wide'?'Wide':'Hands'
const proof=shot==='hands'?[82,98,114,168,178,188]:[12,48,83,116,142,145,159,196,231]
mkdirSync(path('Records',panels),{recursive:true})
if(!pipe||print)mkdirSync(path('Prints',panels),{recursive:true})
if(levels)mkdirSync(path('OpenToonz','inputs'),{recursive:true})
function save(name:string,value:Buffer|string){
  if(existsSync(name)){
    const stat=lstatSync(name)
    if(stat.isFile()&&readFileSync(name).equals(typeof value==='string'?Buffer.from(value):value))return
    throw Error('Use an empty destination. Existing drawing differs at '+name)
  }
  writeFileSync(name+'.part',value,{flag:'wx'})
  renameSync(name+'.part',name)
}
function png(svg:string,w:number){
  return new Resvg(svg,{font:{loadSystemFonts:false},fitTo:{mode:'width',value:w}}).render().asPng()
}
for(let t=first;t<=Math.min(frames,last+(half?.5:0));t+=half?.5:1){
  const disk=statfsSync(dir)
  if(disk.bavail*disk.bsize<125*2**20)throw Error('Low disk space. Save the remaining exposures on a larger volume.')
  const n=String(half?2*(t-1)+1:t).padStart(4,'0'),level=levels&&(!forCut||lens(t,'film')===shot)
  const q=frame(t,{shot,quality:'detailed',pass:'color'})
  const ids=[...q.svg.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  const ref=[...q.svg.matchAll(/url\(#([^)]+)\)/g)].map(m=>m[1])
  if(new Set(ids).size!==ids.length||ref.some(id=>!ids.includes(id)))throw Error('Unresolved paint on frame '+t)
  if(level){
    for(const [name,svg] of Object.entries(q.levels()))
      save(path('OpenToonz','inputs',name+'.'+n+'.png'),png(svg,1920))
  }
  const data=png(q.svg,width)
  if(!pipe||print&&proof.includes(t)){
    save(path('Prints',panels,n+'.png'),data)
    if(!pipe||t===142||t===168)save(path('Prints',panels,n+'.svg'),q.svg)
  }
  const {oru,ama,cue}=q.scene
  const {drop,angle,lever}=response(t)
  const hits=Object.fromEntries(Object.entries(q.hits).filter(([k])=>!/dial-|stud|needle|line-|rim-/.test(k)))
  const stats={frame:t,shot:q.use,quality:'detailed',pass:'color',width,level,triangles:q.triangles,
    oru:oru.report,ama:ama.report,share:cue.share,drop,angle,lever,hits,coordinates:true}
  save(path('Records',panels,n+'.json'),JSON.stringify(stats)+'\n')
  if(pipe&&!process.stdout.write(data))await once(process.stdout,'drain')
  console.error(panels,t,q.triangles,'triangles',Math.round(process.memoryUsage().rss/2**20),'MiB RAM',Math.floor(disk.bavail*disk.bsize/2**20),'MiB free')
}
