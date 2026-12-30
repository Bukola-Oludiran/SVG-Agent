/** Restore a selected passage to video without expanding the project.
 * Only artist overlays come from PNGs. All other levels use their vectors. */
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {pipeline} from 'node:stream/promises'
import {writeFileSync,unlinkSync,statSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {z} from 'zod'
import {Catalog,fileDigest,requireSpace} from '../../../src/film/storage/catalog.ts'
import {stage} from '../../../src/film/storage/files.ts'
import {digest,numberFor} from '../../../src/film/storage/model.ts'
import {glassRecord} from '../../../src/film/storage/layout.ts'
import {soundPath} from '../../../src/film/storage/below-media.ts'
import {celPath,checkSource,reader,savedCel,validateMedia} from '../../../src/film/storage/below-plan.ts'
import {levels,type Level} from '../lantern/stage.mts'
import {raster,validate} from '../return/drawing.mts'
import {takeSchema,range} from './score.mts'
import {art} from './drawing.mts'

const frame=z.number().int().min(1).max(range.end)
const settings=z.object({
  first:frame,last:frame,width:z.number().int().min(320).max(3840).multipleOf(32).default(1920),
  out:z.string().min(1)
}).strict().refine(r=>r.last>=r.first,'Choose an ordered frame interval')
type Options=z.infer<typeof settings>
type Project=Awaited<ReturnType<typeof select>>
type Row=z.infer<typeof glassRecord>
type Proof={t:number,part:string,rgba:string,shared:string,manual:Level[]}
const reserve=2**30

async function select(db:Catalog,name:string,options:Options){
  const snapshot=db.open(name)
  await checkSource(snapshot)
  db.read(snapshot.doc.source!)
  const read=reader(db,snapshot)
  const take=takeSchema.parse(JSON.parse(read('Take.json').toString()))
  const effects=validateMedia({tree:snapshot.tree,read},take)
  const rows:Row[]=[]
  for(let t=options.first;t<=options.last;t++){
    const path='glass/records/'+numberFor(t)+'.json'
    const row=glassRecord.parse(JSON.parse(read(path).toString()))
    if(row.t!==t||row.take.answerDelay!==take.answerDelay)throw Error('Mixed takes at '+path)
    for(const level of levels)savedCel(snapshot.tree,row,level)
    rows.push(row)
  }
  return {db,snapshot,read,rows,take,options,effects}
}

function savedPaint(bytes:Buffer,width:number){
  if(bytes.length<33||bytes.toString('hex',0,8)!=='89504e470d0a1a0a'||
    bytes.toString('ascii',12,16)!=='IHDR'||bytes.readUInt32BE(16)!==width||bytes.readUInt32BE(20)!==width*9/16)
    throw Error('Use a painted PNG at the recorded camera size')
  const link='data:image/png;base64,'+bytes.toString('base64')
  return '<image xmlns:xlink="http://www.w3.org/1999/xlink" width="1920" height="1080" xlink:href="'+link+'"/>'
}

function picture(project:Project,row:Row){
  const {snapshot,take,db}=project
  const scene=art(row.t,take)
  const svg=scene.image()
  validate(svg)
  if(digest(svg)!==row.svg)throw Error('Renderer changed at frame '+row.t)
  const manual:Level[]=[]
  for(const level of levels){
    const key=celPath(row.t,level),ref=snapshot.tree.get(key)!
    if(digest(scene.image([level]))!==row.layers[level]?.svg)throw Error('Wrong vector level '+key)
    if('draw' in ref)continue
    scene.layers[level]=savedPaint(db.bytes(ref,64*2**20),row.pixel)
    manual.push(level)
  }
  const pixels=raster(manual.length?scene.image():svg,project.options.width).pixels
  return {manual,pixels}
}

async function* images(project:Project,frames:Proof[],folder:string){
  for(const row of project.rows){
    requireSpace(folder,8*2**20,reserve)
    const {manual,pixels}=picture(project,row)
    frames.push({t:row.t,part:row.part,shared:row.shared,rgba:digest(pixels),manual})
    yield pixels
    if(frames.length%4===0)global.gc?.()
  }
}

function encoder(width:number,out:string){
  const convert='scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
    +'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709'
  return ['-v','error','-nostdin','-f','rawvideo','-pixel_format','rgba','-video_size',width+'x'+(width*9/16),
    '-framerate',String(range.fps),'-i','pipe:0','-filter_threads','1','-vf',convert,'-an','-c:v','libx264',
    '-threads','2','-preset','fast','-crf','14','-g','15','-video_track_timescale','30000',
    '-movie_timescale','30000','-movflags','+faststart','-n',out]
}

function joinSound(project:Project,folder:string,mute:string){
  const {first,last}=project.options
  requireSpace(folder,statSync(mute).size+16*2**20,reserve)
  const temp=join(folder,'Zephyr.wav'),take=join(folder,'Take.json')
  writeFileSync(temp,project.read(soundPath),{flag:'wx'})
  writeFileSync(take,JSON.stringify(project.take),{flag:'wx'})
  const span=['--first',String(first),'--last',String(last)]
  const run=(path:string,args:string[])=>{
    const file=fileURLToPath(new URL(path,import.meta.url))
    execFileSync('python3',['-I','-B',file,...args,...span],{stdio:'pipe'})
  }
  run('./captions.py',[join(folder,'Preview.vtt'),'--take',take])
  run('../station/finish.py',[mute,temp,join(folder,'Preview.mp4'),'--chapter','12'])
  for(const path of [temp,take,mute])unlinkSync(path)
}

async function encode(project:Project,folder:string,path:string){
  const frames:Proof[]=[]
  const child=spawn('ffmpeg',encoder(project.options.width,path),{stdio:['pipe','ignore','inherit']})
  const done=once(child,'close')
  try{
    const [[code]]=await Promise.all([done,pipeline(images(project,frames,folder),child.stdin)])
    if(code!==0||frames.length!==project.rows.length)throw Error('Incomplete preview')
  }catch(error){
    if(child.exitCode===null)child.kill()
    await Promise.allSettled([done])
    throw error
  }
  return frames
}

async function print(project:Project,folder:string){
  const {first,last,width}=project.options
  const {effects}=project
  const path=join(folder,'Preview.mp4')
  const mute=effects?join(folder,'Images.mp4'):path
  const frames=await encode(project,folder,mute)
  if(effects)joinSound(project,folder,mute)
  const name=project.snapshot.doc.name
  const proof={name,first,last,width,effects,frames,digest:fileDigest(path)}
  writeFileSync(join(folder,'Preview.json'),JSON.stringify(proof,null,2)+'\n',{flag:'wx'})
}

export async function preview(file:string,name:string,input:z.input<typeof settings>){
  const options=settings.parse(input)
  const db=new Catalog(file)
  try{
    const project=await select(db,name,options)
    await stage(options.out,[],12*2**20,reserve,async folder=>print(project,folder!))
  }finally{db.close()}
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [file,name,out,a,b,w='1920']=process.argv.slice(2)
  if(!file||!name||!out||!a||!b||process.argv.length>8)
    throw Error('Use preview.mts FILE REVISION NEW_DIR FIRST LAST [WIDTH]')
  await preview(file,name,{out,first:Number(a),last:Number(b),width:Number(w)})
}
