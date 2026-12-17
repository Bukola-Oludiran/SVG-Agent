import assert from 'node:assert/strict'
import { mkdirSync,readFileSync,writeFileSync,statSync } from 'node:fs'
import { join,resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { sha256 } from '../../../scripts/image-rig/release.mjs'
import { decode } from '../../../scripts/image-rig/png.mjs'
import { fingerprint,digest,errorMap,anomalies } from '../../../scripts/image-rig/regression.mjs'
import { compareHeads,neutral,edits,compile,verifyLocked } from './revisions.mjs'

const [input,take,destination]=process.argv.slice(2).map(p=>resolve(p))
const read=file=>JSON.parse(readFileSync(file))
const ref=read(new URL('reference.json',import.meta.url))
const p=read(input)
const base=compile(p),heads=verifyLocked(p,ref)
const movie=join(take,'movie'), m=read(join(movie,'manifest.json'))
const film=join(take,'source/film.json')
assert.equal(digest(read(film)),digest(base))
assert.equal(sha256(readFileSync(film)),m.sourceSha256)
assert.equal(m.totalFrames,144)
assert.equal(m.frames.length,144)
assert.ok(m.verifyAll&&m.deterministic&&m.mp4Complete&&m.lossyComparison.ok)
assert.deepEqual(m.recheckedFrames,Array.from({length:144},(_,i)=>({frame:143-i,same:true})))
for(const [i,f] of m.frames.entries()){
  assert.equal(f.frame,i)
  assert.equal(sha256(readFileSync(join(movie,f.file))),f.sha256)
}
assert.equal(digest(m.frames.map(f=>f.sha256)),ref.frameHashes,
  'Frame hashes changed. Inspect the saved render in Chromium '+ref.chromium+' before classification.')
const rotation=p.binding.motion.tracks.find(t=>t.id==='head-rotation')
assert.ok(rotation.keys.every(k=>k.value>=ref.headRollDegrees[0]&&k.value<=ref.headRollDegrees[1]))
assert.deepEqual(Object.keys(p.design.landmarks.views),ref.views)
const report={reference:ref,chromium:m.chromium,version:fingerprint(p),shots:p.cuts,
  render:{ms:m.stages.reduce((a,b)=>a+b.ms,0),peakHostKiB:Math.max(...m.stages.map(s=>s.hostPeakKiB)),
    movieBytes:statSync(join(movie,'study.mp4')).size,reverseChecks:m.recheckedFrames.length,
    psnrDb:Number(m.lossyComparison.averageDb),film:m.sourceSha256},revisions:{}}
mkdirSync(destination)
const save=(name,data)=>writeFileSync(join(destination,name),data,{flag:'wx'})
const bundle=await build({entryPoints:['src/film/player.ts'],bundle:true,write:false,globalName:'agent',format:'iife',platform:'browser'})
const size=500
const browser=await chromium.launch({args:['--disable-partial-raster','--default-tile-width=1024','--default-tile-height=1024']})
const frames=[],samples=[]
async function run(name,film){
  const page=await browser.newPage({viewport:{width:size,height:size}})
  await page.setContent('<style>*{margin:0}#stage{width:500px;height:500px;overflow:hidden}</style><div id="stage"></div>')
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  await page.evaluate(async film=>{
    window.player=await agent.createFilm(document.querySelector('#stage'),film,{observeVisibility:false,respectReducedMotion:false})
  },film)
  const changes=[]
  for(let f=0;f<144;f++){
    const state=await page.evaluate(async f=>{
      await player.seek(f/24)
      const svg=[...document.querySelectorAll('#stage svg')].find(s=>getComputedStyle(s).visibility==='visible')
      const rect=id=>{
        const r=svg.querySelector('#'+id).getBoundingClientRect()
        // Bound the full stroke, then round out to the covered pixel grid.
        return [Math.floor(r.left-3),Math.floor(r.top-3),Math.ceil(r.right+3),Math.ceil(r.bottom+3)]
      }
      const ids=id=>[...svg.querySelector('#'+id).children].filter(c=>{
        const s=getComputedStyle(c)
        return s.display!=='none'&&+s.opacity>0
      }).map(c=>c.id)
      const pivot=new DOMPoint(328,314).matrixTransform(svg.querySelector('#head').getScreenCTM())
      const result={head:ids('features'),hand:ids('grip'),light:ids('lighting'),xy:[pivot.x,pivot.y],
        color:rect('cuff'),blink:[237,145,333,264],grip:rect(ids('grip')[0])}
      const parent=svg.parentNode,next=svg.nextSibling
      svg.remove();parent.insertBefore(svg,next)
      return result
    },f)
    for(const id of ['head','hand','light'])assert.equal(state[id].length,1,'Gap or duplicate '+id+' at '+f)
    const png=await page.screenshot({animations:'disabled'})
    if(name==='base'){
      frames.push({png,state})
      samples.push({hash:sha256(png),cut:m.frames[f].shot,xy:state.xy})
      continue
    }
    const before=frames[f]
    if(before.png.equals(png))continue
    const allowed=name==='color'?[state.color]:name==='blink'&&f>=32&&f<40?[state.blink]:
      name==='hand'&&f>=65&&f<106?[state.grip,before.state.grip]:[]
    const pixels=buf=>decode(buf,size,size)
    const diff=errorMap(pixels(before.png),pixels(png),size,allowed)
    if(diff.protectedPixels){
      save(name+'-'+f+'-before.png',before.png)
      save(name+'-'+f+'-after.png',png)
      throw Error(name+' at '+f+' '+JSON.stringify({diff,allowed}))
    }
    if(diff.changed)changes.push({frame:f,...diff})
  }
  await page.close()
  console.log(name,changes.length)
  return changes
}
async function playback(){
  const page=await browser.newPage()
  const start=performance.now()
  await page.goto(pathToFileURL(join(take,'player/film.html')).href)
  await page.waitForSelector('#stage svg')
  const startupMs=Math.round(performance.now()-start)
  const playback=await page.evaluate(async()=>{
    const bar=document.querySelector('#seek'),button=document.querySelector('#play')
    const seen=new Set([0])
    button.click()
    const start=performance.now()
    while(performance.now()-start<6500){
      await new Promise(requestAnimationFrame)
      seen.add(Math.round(Number(bar.value)*24))
      if(seen.has(143))break
    }
    return {droppedFrames:Array.from({length:144},(_,i)=>i).filter(i=>!seen.has(i)),endFrame:Math.max(...seen)}
  })
  await page.close()
  assert.ok(playback.endFrame>=142,'Player did not reach the end')
  return {startupMs,...playback}
}
try{
  assert.equal(browser.version(),m.chromium,'Run comparisons with the render browser')
  report.player=await playback()
  await run('base',base)
  report.temporal=anomalies(samples)
  assert.deepEqual(report.temporal,{isolated:[],reversals:[]})
  for(const [name,edit] of Object.entries(edits(p))){
    const row=report.revisions[name]={...edit.record,neutral:compareHeads(heads,neutral(edit.plan))}
    row.rollback=digest(compile(edit.rollback()))
    assert.equal(row.rollback,digest(base))
    const child=compile(edit.plan)
    row.film=digest(child)
    row.frames=await run(name,child)
    const changed=row.frames.map(r=>r.frame)
    if(name==='hidden')assert.equal(changed.length,0)
    if(name==='color')assert.ok(changed.includes(0)&&changed.includes(100))
    if(name==='hand')assert.deepEqual(changed,Array.from({length:41},(_,i)=>i+65))
    if(name==='blink')assert.deepEqual(changed,[32,33,34,36,37,38,39])
  }
  report.passed=true
} catch(e){
  report.error=e.message
  throw e
} finally {
  await browser.close()
  save('comparison.json',JSON.stringify(report,null,2))
}
