/** Bound the number of resident drawings. Only the coordinator touches SQLite or disk. */
import {fork,type ChildProcess} from 'node:child_process'
import {createRequire} from 'node:module'
import {pathToFileURL} from 'node:url'
import type {Batch,Bytes} from '../../../examples/life/storage.mts'
export type Task=Batch&{accept:(files:Bytes)=>void}

function draw(child:ChildProcess,task:Batch){
  return new Promise<Bytes>((ok,fail)=>{
    function clean(){
      child.off('message',message);child.off('exit',exit);child.off('error',error)
    }
    function error(e:Error){clean();fail(e)}
    function exit(code:number|null){error(Error('Drawing worker stopped ('+code+')'))}
    function message(answer:{files:Bytes,error?:string}){
      clean()
      if(answer.error!==undefined)fail(Error('Frame '+task.job.t+' '+task.job.view+': '+answer.error))
      else ok(answer.files)
    }
    child.once('message',message).once('error',error).once('exit',exit)
    child.send({job:task.job,levels:task.levels,recordWidth:task.recordWidth},e=>{if(e)error(e)})
  })
}

export async function processDrawings(tasks:Task[],jobs:number,progress?:(done:number,total:number)=>void){
  if(!Number.isInteger(jobs)||jobs<1||jobs>8)throw Error('Choose 1 to 8 workers')
  let next=0,done=0,stopped=false
  const children:ChildProcess[]=[]
  async function run(){
    const child=fork(new URL('./worker.mts',import.meta.url),[],{
      execArgv:['--expose-gc','--import',pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href],serialization:'advanced',
      stdio:['ignore','ignore','inherit','ipc'],env:{...process.env,TSX_DISABLE_CACHE:'1'}})
    children.push(child)
    while(!stopped&&next<tasks.length){
      const task=tasks[next++]!
      const files=await draw(child,task)
      if(stopped)return
      task.accept(files)
      progress?.(++done,tasks.length)
    }
  }
  const queue=Array.from({length:Math.min(jobs,tasks.length)},run)
  try{await Promise.all(queue)}
  finally{
    stopped=true
    for(const child of children)child.kill()
    await Promise.allSettled(queue)
  }
}
