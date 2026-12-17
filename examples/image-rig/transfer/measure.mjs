// Rebuild each author's standard handoff in a profile without the optional skill.
// Never write to the trial itself. Preserve failed builds and frames in the evidence directory.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'
import { sha256 } from '../../../scripts/image-rig/release.mjs'
import { errorMap } from '../../../scripts/image-rig/regression.mjs'
import { decode } from '../../../scripts/image-rig/png.mjs'

const read=path=>JSON.parse(readFileSync(path))
const protocol=read(new URL('protocol.json',import.meta.url))
const {size,frames,fps,delay}=protocol

export function measure(subject,reference,first,second){
  const task=protocol.subjects[subject]
  assert.ok(task&&Object.hasOwn(protocol.subjects,subject),'Unknown subject')
  assert.equal(first.length,frames)
  assert.equal(second.length,frames)
  const original=first[0]
  const result={rest:errorMap(reference,original,size,[[0,0,size,size]]).mean,
    protectedPixels:0,incorrectDelay:[],outsideAction:[],changed:[],missingPeak:[]}
  for(let i=0;i<frames;i++){
    const current=errorMap(original,first[i],size,[task.region])
    const revision=errorMap(original,second[i],size,[task.region])
    result.protectedPixels+=current.protectedPixels+revision.protectedPixels
    if(!first[Math.max(0,i-delay)].equals(second[i]))result.incorrectDelay.push(i)
    if(current.changed){
      result.changed.push(i)
      if(i<=task.first||i>=task.last)result.outsideAction.push(i)
    }else if(i>=task.peaks[0]&&i<=task.peaks[1])result.missingPeak.push(i)
  }
  result.local=result.protectedPixels===0&&!result.incorrectDelay.length&&
    !result.outsideAction.length&&!result.missingPeak.length
  return result
}

function run(subject,folder,out){
  const film=join(process.env.SVG_AGENT_DIR,'skills/svg-agent-direct/scripts/film.sh')
  const command=(...args)=>execFileSync(film,args,{cwd:out,stdio:'inherit'})
  const input=readFileSync(join(folder,'reference.png'))
  mkdirSync(out)
  const result={subject,reference:sha256(input),protocol:sha256(readFileSync(new URL('protocol.json',import.meta.url)))}
  try{
    const data=['source','revised'].map(label=>{
      const compiled=join(out,label+'-build'),movie=join(out,label)
      command('shot','build',join(folder,label),compiled)
      const json=join(compiled,'film.json'),p=read(json)
      assert.deepEqual([p.width,p.height,p.fps,p.shots.length,p.shots[0].durationFrames],[size,size,fps,1,frames])
      const svg=readFileSync(join(compiled,'art.svg'),'utf8')
      assert.doesNotMatch(svg,/<image\b|data:image/i)
      command('render',json,movie,'--fresh-svg','--verify-all')
      const m=read(join(movie,'manifest.json'))
      assert.ok(m.deterministic&&m.mp4Complete&&m.verifyAll)
      assert.deepEqual(m.recheckedFrames,Array.from({length:frames},(_,i)=>({frame:frames-1-i,same:true})))
      result[label]={art:sha256(svg),film:sha256(readFileSync(json)),bytes:Buffer.byteLength(svg),
        browser:m.chromium,reverse:m.recheckedFrames.length}
      return m.frames.map(({file,sha256:hash},i)=>{
        assert.equal(file,'frame-'+String(i).padStart(6,'0')+'.png')
        const png=readFileSync(join(movie,file))
        assert.equal(sha256(png),hash)
        return Buffer.from(decode(png,size,size))
      })
    })
    result.metrics=measure(subject,Buffer.from(decode(input,size,size)),...data)
    result.sameArt=result.source.art===result.revised.art
    if(!result.metrics.local||!result.sameArt)process.exitCode=1
  }catch(e){
    result.error=e.message
    throw e
  }finally{
    writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2),{flag:'wx'})
  }
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const [subject,folder,out]=process.argv.slice(2)
  run(subject,resolve(folder),resolve(out))
}
