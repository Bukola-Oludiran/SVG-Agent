/** One pass from posed vectors to RGBA video, transparent levels and
 * proof records. Archive all the ink and only rewrite changed levels. */
import {mkdirSync,statfsSync,existsSync,lstatSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {once} from 'node:events'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {gzipSync} from 'node:zlib'
import {Resvg} from '@resvg/resvg-js'
import {doc} from '../wind/ink.mts'
import {frames,takeSpec} from './timeline.mts'
import {layers,levels} from './scene.mts'
import {revision} from './revision.mts'
import {cel} from './cel.mts'

const [folder,from,to,w,d,source]=process.argv.slice(2)
const start=Number(from),stop=Number(to),width=Number(w),pixel=Number(d)
if(!folder||![start,stop,width,pixel].every(Number.isInteger)||start<1||stop>frames||stop<start||
   width<320||width>7680||width%16||pixel<0||pixel>3840||pixel%32)
  throw Error('Supply output folder, first row, last row, image width, cel width or zero, and optional parent take.')
const toFile=(...parts:string[])=>join(folder,...parts)
const hash=(b:string|Buffer)=>createHash('sha256').update(b).digest('hex')
const take=(dir:string)=>takeSpec.parse(JSON.parse(readFileSync(join(dir,'Take.json'),'utf8')))
const edit=take(folder),change=source?revision(take(source),edit):undefined
if(source&&resolve(folder)===resolve(source))throw Error('Do not overwrite the parent take')
for(const dir of ['Records','Vectors',...pixel?['OpenToonz/inputs']:[]])mkdirSync(toFile(dir),{recursive:true})
const save=(path:string,b:Buffer|string)=>{
  if(existsSync(path)){
    if(lstatSync(path).isFile()&&readFileSync(path).equals(Buffer.from(b)))return
    throw Error('Previous drawing differs. Use a new take for '+path)
  }
  const tmp=path+'.'+process.pid+'.part'
  writeFileSync(tmp,b,{flag:'wx'});renameSync(tmp,path)
}
const raster=(svg:string,w:number)=>new Resvg(svg,{fitTo:{mode:'width',value:w},font:{loadSystemFonts:false}}).render()
function check(whole:string,t:number){
  const ids=[...whole.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1])
  const refs=[...whole.matchAll(/url\(#([^)]+)\)/g)].map(m=>m[1])
  if(new Set(ids).size!==ids.length||refs.some(id=>!ids.includes(id))||/\b(NaN|Infinity|undefined)\b/.test(whole)
     ||/<(?:image|foreignObject|script)\b/.test(whole))throw Error('Check frame references at '+t)
}
async function emit(t:number){
  const then=Date.now(),stat=statfsSync(toFile('.')),free=Math.floor(stat.bavail*stat.bsize/2**20)
  if(free<512)throw Error('Low disk space. Preserve the existing frames and resume on a larger volume.')
  const n=String(t).padStart(4,'0')
  const subset=change?.level(t)??'all'
  if(subset==='none')throw Error('Reuse this row directly from the parent take')
  const q=layers(t,{quality:'detailed',pass:'color',edit})
  const {art}=q
  const {defs,scene:s,triangles}=q
  const {frame:f}=s
  const {a,o}=s.kind==='glove'?s.s:{a:s.a.actor,o:s.o.actor}
  let previous:Record<string,string>|undefined
  if(source){
    const info=JSON.parse(readFileSync(join(source,'Records',n+'.json'),'utf8'))
    if(info.width!==width||info.pixel!==pixel||info.row!==t)throw Error('Match page sizes and clocks in a revision')
    previous=info.layerHash
    if(hash(readFileSync(join(source,'Vectors',n+'.json.gz')))!==info.archiveHash)
      throw Error('Source vectors differ at '+n)
  }
  const whole=doc(defs+levels.map(l=>art[l]).join(''))
  check(whole,t)
  const layerHash=Object.fromEntries(levels.map(l=>[l,hash(art[l])]))
  const changed=levels.filter(l=>!previous||previous[l]!==layerHash[l])
  const vector=gzipSync(JSON.stringify({defs,art}),{level:2})
  save(toFile('Vectors',n+'.json.gz'),vector)
  const made:Record<string,string>={}
  if(pixel)for(const l of changed){
    const plate=raster(doc(defs+art[l]),pixel)
    if(l==='City'){
      const p=plate.pixels
      for(let j=3;j<p.length;j+=4)if(p[j]!==255)throw Error('Open field on City at '+n)
    }
    const png=cel(plate)
    made[l]=hash(png)
    save(toFile('OpenToonz','inputs',l+'.'+n+'.png'),png)
  }
  const still=raster(whole,width)
  const raw=still.pixels
  if(raw.length!==width*(width*9/16)*4)throw Error('Bad projected size')
  for(let j=3;j<raw.length;j+=4)if(raw[j]!==255)throw Error('Open field on film at '+n)
  const actors=[o,a].map(r=>({actor:r.v.job.actor,head:r.v.get('head'),pose:r.v.head,
    wrist:r.right.chain.c,left:r.left.report,right:r.right.report}))
  const record={row:t,cut:f.id,width,pixel,pass:o.job.pass,quality:o.job.quality,
    totalTrianglesRedrawn:triangles,vectorHash:hash(whole),archiveHash:hash(vector),rgbaHash:hash(raw),
    layerHash,changed,made,actors,grip:a.grip.right.contacts.length,aperture:f.shot.view,time:f.w,
    bird:s.kind==='glove'?s.s.q.here:s.bird.point.p,
    motion:s.kind==='glove'?{pads:s.s.o.pads,toes:s.s.q.toes,contact:s.s.q.contact}:
      [s.o,s.a].map(({m,who,actor,focus})=>({who,head:m.place.world(actor.v.get('head')),look:m.place.world(focus),
        right:m.place.world(actor.right.chain.c),s:m.s,phase:m.phase,air:m.air,
        feet:[m.feet.left,m.feet.right].map(q=>({ankle:m.place.world(q.ankle),
          angle:q.angle,pivot:q.contact&&m.place.world(q.contact)}))}))}
  save(toFile('Records',n+'.json'),JSON.stringify(record)+'\n')
  if(!process.stdout.write(raw))await once(process.stdout,'drain')
  console.error(n,f.id,changed.join(','),triangles,'faces',Date.now()-then,'ms',Math.round(process.memoryUsage().rss/2**20),'MiB RAM',free,'MiB available')
}
for(let t=start;t<=stop;t++){await emit(t);global.gc?.()}
