/** Reprint the three synchronized views. Never spool a stack of stills. */
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {mkdirSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {pipeline} from 'node:stream/promises'
import {fileURLToPath} from 'node:url'
import {stage} from '../../../src/film/storage/files.ts'
import {digest} from '../../../src/film/storage/model.ts'
import type {PlateView} from '../../../src/construction/life/head-depth.ts'
import {raster,validate} from '../return/drawing.mts'
import {study,finish,range,type Finish} from './score.mts'
import {swing} from './swing.mts'
import {cabin,lampCover} from './cabin.mts'

type Interval={first:number,last:number}
type Proof={svg:string,pixels:string}
type Row={t:number,cover?:ReturnType<typeof lampCover>,pose?:string,drawings:Partial<Record<Finish,Proof>>}
const width=1920,fps=range.fps

export async function printStudy(out:string,span:Interval=study){
  const {first,last}=span
  if(!Number.isInteger(first)||!Number.isInteger(last)||first<study.first||last>study.last||first>last)
    throw Error('Choose ordered film frames within the swing, '+study.first+' to '+study.last)
  const frames:Row[]=Array.from({length:last-first+1},(_,i)=>({t:first+i,drawings:{}}))
  mkdirSync(dirname(resolve(out)),{recursive:true})
  await stage(out,[],frames.length*512*1024,0,async dir=>{
    for(const pass of finish.options)await printPass(dir!,frames,pass)
    const log=JSON.stringify({first,last,width,fps,frames},null,2)+'\n'
    writeFileSync(join(dir!,'study.json'),log,{flag:'wx'})
  })
}

async function printPass(dir:string,frames:Row[],pass:Finish){
  const args=encoder(join(dir,pass+'.mp4'))
  const child=spawn('ffmpeg',args,{stdio:['pipe','ignore','inherit']})
  const done=once(child,'close')
  try{
    const [[code]]=await Promise.all([done,pipeline(images(frames,pass),child.stdin)])
    if(code!==0)throw Error('Could not finish the '+pass+' study')
  }catch(error){
    if(child.exitCode===null)child.kill()
    throw error
  }
}

function encoder(out:string){
  const convert='scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,'
    +'setparams=range=tv:colorspace=bt709:color_primaries=bt709:color_trc=bt709'
  return ['-v','error','-nostdin','-f','rawvideo','-pixel_format','rgba','-video_size',width+'x'+(width*9/16),
    '-framerate',String(fps),'-i','pipe:0','-filter_threads','1','-vf',convert,'-an','-c:v','libx264',
    '-threads','2','-preset','fast','-crf','13','-g','15','-video_track_timescale','30000',
    '-movie_timescale','30000','-movflags','+faststart','-n',out]
}

async function* images(frames:Row[],pass:Finish){
  for(const row of frames){
    yield image(row,pass)
    if(row.t%6===0)global.gc?.()
  }
}

function image(row:Row,pass:Finish){
  const pose=swing(row.t)
  const shot=cabin(pose,pass,(c,q)=>{
    const key=registration(c,pose.camera)
    if(row.pose!==undefined&&row.pose!==key)throw Error('Registration changed at frame '+row.t)
    row.pose=key
    row.cover??=lampCover(c,q)
  })
  if(!row.pose||!row.cover)throw Error('Missing construction evidence for frame '+row.t)
  const svg=shot.image()
  validate(svg)
  const pixels=raster(svg,width).pixels
  row.drawings[pass]={svg:digest(svg),pixels:digest(pixels)}
  return pixels
}

function registration(c:PlateView,camera:ReturnType<typeof swing>['camera']){
  const z=digest(Buffer.from(c.depth.buffer)),ids=digest(Buffer.from(c.ids.buffer))
  const fields=digest(JSON.stringify(c.fields))
  const pose={z,ids,fields,camera:digest(JSON.stringify(camera)),ox:c.ox,oy:c.oy,scale:c.scale}
  return digest(JSON.stringify(pose))
}

async function main(args:string[]){
  if(args.length!==1&&args.length!==3)throw Error('Use study.mts NEW_DIR [FIRST LAST]')
  const span=args.length===1?study:{first:Number(args[1]),last:Number(args[2])}
  await printStudy(args[0]!,span)
  console.log('Saved the three passes and registration checks in',args[0])
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  main(process.argv.slice(2)).catch(error=>{
    console.error(error instanceof Error?error.message:String(error))
    process.exitCode=1
  })
}
