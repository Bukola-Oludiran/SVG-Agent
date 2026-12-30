/** A complete effects take lets the director restore an arbitrary excerpt. */
import {join} from 'node:path'
import {readFileSync,writeFileSync} from 'node:fs'
import {sequence,takeSchema,type Take} from '../../../examples/life/below/score.mts'
import {digest} from './model.ts'

export const soundPath='glass/inputs/Zephyr.wav'
export const trackPath='glass/Effects.vtt'
export const timingPath='glass/Timing.json'

export function timing(take:Take,mix:string,captions:string){
  const times={...sequence(take),mix,captions}
  return Buffer.from(JSON.stringify(times,null,2)+'\n')
}

export function register(root:string){
  const take=takeSchema.parse(JSON.parse(readFileSync(join(root,'Take.json'),'utf8')))
  const mix=digest(readFileSync(join(root,soundPath)))
  const captions=digest(readFileSync(join(root,trackPath)))
  writeFileSync(join(root,timingPath),timing(take,mix,captions),{flag:'wx'})
}

import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {isDeepStrictEqual} from 'node:util'
import {range} from '../../../examples/life/below/score.mts'
import type {Plan} from './below-plan.ts'
import type {Catalog} from './catalog.ts'
import type {Tree} from './model.ts'

const step=4*48000/range.fps
const lead=44
const sampleRate=48000
const script=fileURLToPath(new URL('../../../examples/life/below/cue-strip.py',import.meta.url))

function strip({read,report:{from,to}}:Plan){
  const a=sequence(from).cues,b=sequence(to).cues
  const span=(a.settle-a.answer)*step
  const args=['-I','-B',script,String(from.answerDelay),String(to.answerDelay)]
  const result=spawnSync('python3',args,{maxBuffer:span+65536,timeout:90000})
  if(result.error)throw result.error
  if(result.status!==0)throw Error('Cannot render the reply. '+result.stderr.toString().slice(-512))
  const end=result.stdout.indexOf(10)
  if(end<1||end>65536||result.stdout.length-end-1!==span)throw Error('Wrong reply length')
  const meta=JSON.parse(result.stdout.subarray(0,end).toString())
  if(!isDeepStrictEqual(a,meta.before)||!isDeepStrictEqual(b,meta.after))throw Error('Check the sound clock')
  if(read(trackPath).toString()!==meta.original)throw Error('Keep edited captions separately')
  return {old:(a.answer-1)*step,next:(b.answer-1)*step,pcm:result.stdout.subarray(end+1),
    captions:Buffer.from(meta.revised,'utf8')}
}

function checkMix(wav:Buffer){
  if(wav.length!==lead+range.end*step||wav.toString('ascii',0,4)!=='RIFF'||
     wav.toString('ascii',8,16)!=='WAVEfmt '||wav.readUInt16LE(20)!==1||wav.readUInt16LE(22)!==2||
     wav.readUInt32LE(24)!==sampleRate||wav.readUInt16LE(34)!==16||
     wav.toString('ascii',36,40)!=='data'||wav.readUInt32LE(40)!==range.end*step)
    throw Error('Use the complete 48 kHz stereo take')
}

/** Subtract and add signed samples before rounding. The old and new
 * sound intervals overlap. No other sample needs to be touched. */
function splice(wav:Buffer,{old,next,pcm}:ReturnType<typeof strip>){
  checkMix(wav)
  const sample=(i:number)=>i<0||i>=pcm.length?0:pcm.readInt16LE(i)
  const end=Math.max(old,next)+pcm.length
  for(let i=Math.min(old,next);i<end;i+=2){
    const value=wav.readInt16LE(lead+i)-sample(i-old)+sample(i-next)
    if(Math.abs(value)>=31785)throw Error('Not enough headroom for the retake')
    wav.writeInt16LE(value,lead+i)
  }
  return wav
}

export function moveReply(db:Catalog,plan:Plan,tree:Tree){
  const cue=strip(plan)
  const wav=splice(plan.read(soundPath),cue)
  const stamp=timing(plan.report.to,digest(wav),digest(cue.captions))
  tree.set(soundPath,db.store([wav]))
  tree.set(trackPath,db.store([cue.captions]))
  tree.set(timingPath,db.store([stamp]))
}
