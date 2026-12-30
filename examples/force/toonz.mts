/** Optional local handoff to the OpenToonz AI Studio scene builder.
 * Keep all levels on one camera. Collapse exact holds only. */
import {mkdirSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {crc32} from 'node:zlib'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {Resvg} from '@resvg/resvg-js'
import {example} from '../../src/construction/library.ts'
import {figureItem} from '../../src/construction/pose.ts'
import {studyView} from '../../src/construction/force/view.ts'
import {studyLayers} from '../../src/construction/force/drawing.ts'
import {benchMotion,timing,listenMotion,listening} from '../../src/construction/force/timing.ts'
const target=resolve(process.argv[2]!),operator=resolve(process.argv[3]!,'agent','acting.py')
if(existsSync(target)||!existsSync(operator))throw Error('Use a new directory and the path to the OpenToonz checkout with agent/acting.py.')
if(process.argv[4]!==undefined&&process.argv[4]!=='--listen')throw Error('Use --listen for the paired study.')
const paired=process.argv[4]==='--listen'
const w=paired?1376:1080,h=paired?1080:1440
const config=paired?listening:timing
mkdirSync(resolve(target,'inputs'),{recursive:true})
const write=(path:string,data:Buffer|string)=>writeFileSync(resolve(target,path),data,{flag:'wx'})
// The camera uses 120 dpi. Supply PNG resolution metadata without resampling.
function dpi(b:Buffer){
  if(b.toString('ascii',12,16)!=='IHDR'||b.readUInt32BE(16)!==w||b.readUInt32BE(20)!==h)
     throw Error('Unexpected SVG raster size.')
  const chunk=Buffer.alloc(21)
  chunk.writeUInt32BE(9,0)
  chunk.write('pHYs',4,'ascii')
  chunk.writeUInt32BE(4724,8)
  chunk.writeUInt32BE(4724,12)
  chunk.writeUInt8(1,16)
  chunk.writeUInt32BE(crc32(chunk.subarray(4,17)),17)
  return Buffer.concat([b.subarray(0,33),chunk,b.subarray(33)])
}
const subjects=(paired?['oru-ready','ama']:['oru-ready']).map((name,i)=>{
 const actor=figureItem.parse(example(name).plan.items[0])
 return {actor,clock:paired?listenMotion(actor):benchMotion(actor),origin:i===0?11:705,
   prefix:paired?(i===0?'Oru':'Ama'):''}
})
const columns:Record<string,number[]>={}
const drawings=new Map<string,number>()
for(let frame=0;frame<config.frames;frame++)for(const {actor,clock,origin,prefix} of subjects){
 const {request,view}=clock(frame)
 const model=studyView(actor,request,paired?{...view,pass:'ink',azimuth:38}:{...view,pass:'color'})
 if(model.mirror!==1)throw Error('This camera uses the right-hand take.')
 for(const [name,paths] of studyLayers(model)){
   if(!paths)continue
   const level=prefix+name
   const digest=level+':'+createHash('sha256').update(paths).digest('hex')
   const id=drawings.get(digest)??frame+1
   if(!drawings.has(digest)){
     const dim=paired?'1376 1080':'660 880'
     const content=paired?`<g transform="translate(${origin} 84)">${paths}</g>`:paths
     const doc=`<svg xmlns="http://www.w3.org/2000/svg" width="${paired?w:660}" height="${paired?h:880}" viewBox="0 0 ${dim}" stroke-linecap="round" stroke-linejoin="round">${content}</svg>`
     const art=new Resvg(doc,{fitTo:{mode:'width',value:w},font:{loadSystemFonts:false}}).render()
     if(!art.pixels.some(q=>q))throw Error('Empty level '+level)
     const path='inputs/'+level+'.'+id.toString().padStart(4,'0')+'.png'
     write(path,dpi(art.asPng()))
     drawings.set(digest,id)
   }
   const cells=columns[level]??=[]
   cells.push(id)
 }
}
const sheet={version:1,fps:config.fps,frames:config.frames,width:w,height:h,paper:[255,255,255,255],columns}
write('sheet.json',JSON.stringify(sheet,null,2)+'\n')
const rows=paired?{wait:1,notice:16,reach:40,hear:62,answer:100,end:108}:
  {touch:1,lean:45,lift:64,firstGap:65,push:85,end:108}
write('events.json',JSON.stringify({offset:1,svg:config,rows},null,2)+'\n')
console.log('Saved',drawings.size,'drawings on',Object.keys(columns).length,'levels')
for(const cmd of ['build','audit']){
  const res=spawnSync('python3',[operator,cmd,resolve(target,'sheet.json'),resolve(target,'scenes',paired?'Listen.tnz':'Weight.tnz')],{stdio:'inherit'})
  if(res.status!==0)throw res.error??Error('OpenToonz '+cmd+' failed')
}
