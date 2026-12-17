// Local integration only. The private reference archive stays outside the checkout.
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { execFileSync } from 'node:child_process'
import { chromium } from 'playwright'
import { build } from 'esbuild'
import { sha256 } from '../../../scripts/image-rig/release.mjs'
import assert from 'node:assert/strict'

const root=resolve(process.argv[2]), out=resolve(process.argv[3])
const read=file=>JSON.parse(readFileSync(file))
const baseline=read(join(root,'outputs/SVG-Agent-Phase-9-Baseline.json'))
const episodes={
  episode:['Missing-Persons-ElevenLabs',[58,220,365,541,601,641,680]],
  'three-revision':['03-Fitted-Revised',[149,164,182,215,349,414,470,471,472,489]],
  'four-revision':['04-The-Count-Revised',[16,37,48,63,77,355,365,382,396,475,476,477,478]],
  ten:['10-Three',[23,24,25,64,290,493,494,552,581,722,937,1016,1096,1152,1231]]
}
const check=()=>{
  for(const [name,digest] of Object.entries(baseline.files))
    assert.equal(sha256(readFileSync(join(root,name))),digest,name)
}
const audio=file=>sha256(execFileSync('ffmpeg',['-loglevel','error','-i',file,'-map','0:a:0','-f','s16le','-'],{maxBuffer:32*1024*1024}))
const pts=file=>execFileSync('ffprobe',['-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','json',file])
const {outputFiles}=await build({entryPoints:['src/film/player.ts'],bundle:true,write:false,globalName:'agent',format:'iife',platform:'browser'})
check()
mkdirSync(out)
const results={protectedFiles:Object.keys(baseline.files).length,episodes:{},failures:[]}
const browser=await chromium.launch({args:['--disable-partial-raster','--default-tile-width=2048','--default-tile-height=1200']})
try{
  results.browser=browser.version()
  for(const [name,[release,extra]] of Object.entries(episodes)){
    const folder=join(root,'work/pilot',name,'film')
    const film=read(join(folder,'film.json')), proof=read(join(folder,'proof.json'))
    const movie=join(root,'outputs','Spin-Cycle-'+release+'.mp4')
    const data=baseline.episodes[name]
    assert.deepEqual(proof.errors,data.existingExceptions)
    assert.equal(proof.reverseChecks,data.reverseChecks)
    assert.equal(Object.keys(proof.hashes).length,data.frameHashes)
    const stamps=JSON.parse(pts(movie)).frames
    assert.equal(stamps.length,data.frameHashes)
    assert.ok(stamps.every((s,i)=>Math.abs(Number(s.best_effort_timestamp_time)-i/24)<.00001))
    const pcm=audio(movie)
    assert.equal(pcm,audio(join(folder,'film.mp4')),name+' audio')
    let n=0
    const frames=new Set(extra)
    for(const shot of film.shots){ frames.add(n); n+=shot.durationFrames; frames.add(n-1) }
    assert.equal(n,data.frameHashes)
    const list=[...frames].sort((a,b)=>a-b)
    const page=await browser.newPage({viewport:{width:1920,height:1080}})
    await page.setContent('<style>*{margin:0}#stage{width:1920px;height:1080px;overflow:hidden}</style><div id="stage"></div>')
    await page.addScriptTag({content:outputFiles[0].text})
    await page.evaluate(async film=>{
      window.player=await agent.createFilm(document.querySelector('#stage'),film,{observeVisibility:false,respectReducedMotion:false})
    },film)
    const row=results.episodes[name]={canonical:sha256(JSON.stringify(film)),pcm,frames:n,samples:list,priorExceptions:proof.errors}
    for(const f of list){
      await page.evaluate(async f=>{
        await player.seek(f/24)
        // The fitted sheet renderer parked hidden drapes on capture.
        for(const node of document.querySelectorAll('g[id^="cotton-f"]')){
          const hide=getComputedStyle(node).display==='none'||getComputedStyle(node).opacity==='0'
          if(hide&&!node.parked){node.parked=[...node.childNodes];node.replaceChildren()}
          if(!hide&&node.parked){node.append(...node.parked);node.parked=null}
        }
        for(const svg of document.querySelectorAll('#stage svg')){
          if(svg.parentElement?.closest('svg'))continue
          const parent=svg.parentNode, next=svg.nextSibling
          svg.remove();parent.insertBefore(svg,next)
        }
      },f)
      const png=await page.screenshot({animations:'disabled'})
      if(sha256(png)!==proof.hashes[f]){
        results.failures.push({name,f,expected:proof.hashes[f],actual:sha256(png)})
        writeFileSync(join(out,name+'-'+f+'.png'),png,{flag:'wx'})
      }
    }
    await page.close()
    console.log(name,row.samples.length,results.failures.length)
  }
  check()
  assert.equal(results.failures.length,0,'Investigate saved frames. Do not update references.')
} finally {
  await browser.close()
  writeFileSync(join(out,'matrix.json'),JSON.stringify(results,null,2),{flag:'wx'})
}
