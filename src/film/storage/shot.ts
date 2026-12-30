/** Restore the PNGs for a single continuous cut. Publish the OpenToonz
 * project only after source hashes, dimensions, timing and levels pass.
 * The trusted studio agent and writer are local. Never run archive code. */
import {spawnSync} from 'node:child_process'
import {lstatSync,renameSync,rmdirSync,unlinkSync,writeFileSync} from 'node:fs'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {cameras} from './model.ts'
import {range as bird} from '../../../examples/life/below/score.mts'
import {range as reel} from '../../../examples/life/umbra/score.mts'
import {range as film} from '../../../examples/life/farewell/score.mts'
import {Catalog,requireSpace} from './catalog.ts'
import {stage} from './files.ts'
import {restore,frames,type Restore} from './restore.ts'
import {levels as river} from '../../../examples/life/return/scene.mts'
import {levels as lamp} from '../../../examples/life/lantern/stage.mts'
import {range} from '../../../examples/life/lantern/shots.mts'
import {levels as station} from '../../../examples/life/station/scene.mts'

function scene(directories:string[],selection?:string){
  const view=['glass','shadow','signal','lamp','main'].find(v=>directories.includes(v))
  const camera=cameras.parse(selection??view??'main')
  if(camera==='glass')return {camera,levels:lamp,last:bird.end}
  if(camera==='shadow')return {camera,levels:lamp,last:reel.end}
  if(camera==='signal')return {camera,levels:lamp,last:film.end}
  if(camera==='lamp')return {camera,levels:lamp,last:range.end}
  if(camera==='main')return {camera,levels:station,last:1110}
  return {camera,levels:river,last:240}
}

export async function shot(db:Catalog,o:Restore & {out:string,frames:string,agent?:string}){
  const snapshot=db.open(o.name)
  const {camera,levels,last:end}=scene(snapshot.doc.directories,o.camera)
  if(!/^\d{1,4}(-\d{1,4})?$/.test(o.frames))throw Error('Choose one frame or one inclusive range')
  const rows=[...frames(o.frames)],first=rows[0]!,last=rows.at(-1)!
  if(last>end)throw Error('Shot exceeds the timeline')
  const opt={...o,camera,plan:true,levels:levels.join(',')}
  const audio=snapshot.tree.get(camera+'/inputs/Zephyr.wav')
  if(audio&&(!('blocks' in audio)||audio.bytes>12*1024*1024))throw Error('Invalid sound level')
  const estimate=await restore(db,opt)
  const extra=2*(audio?.bytes??0)+4*1024*1024
  const size=estimate.allocatedEstimate+extra
  const available=requireSpace(dirname(resolve(o.out)),0,0)
  const guess={...estimate,allocatedEstimate:size,available,fits:available>=size+o.reserve,
    first,last,camera,levels:levels.length,sound:!!audio}
  if(o.plan)return guess
  if(!o.agent||!lstatSync(join(o.agent,'acting.py'),{throwIfNoEntry:false})?.isFile())
    throw Error('Supply --agent with the trusted local OpenToonz agent directory')
  const agent=resolve(o.agent),script=fileURLToPath(new URL('../../../examples/life/station/xsheet.py',import.meta.url))
  let project:unknown
  await stage(o.out,[],size,o.reserve,async dest=>{
    const root=dest!,work=join(root,'drawings')
    const data=await restore(db,{...opt,out:work,plan:false,reserve:o.reserve+extra})
    if(!('checked' in data)||data.checked!==levels.length*rows.length)throw Error('Incomplete levels in shot')
    renameSync(join(work,camera),join(root,camera))
    rmdirSync(work)
    const sound=join(root,'source.wav')
    if(audio&&'blocks' in audio)writeFileSync(sound,db.bytes(audio),{flag:'wx'})
    const args=[script,root,'--agent',agent,'--camera',camera,'--first',String(first),'--last',String(last)]
    if(audio)args.push('--sound',sound)
    const result=spawnSync('python3',['-I','-B',...args],{encoding:'utf8',timeout:120000})
    if(result.error)throw result.error
    if(result.status!==0)throw Error('OpenToonz assembly failed '+result.stderr.slice(-768))
    if(audio)unlinkSync(sound)
    project=JSON.parse(result.stdout)
  })
  return {name:o.name,out:o.out,project}
}
