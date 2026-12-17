import { test } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { cpSync,existsSync,readFileSync,realpathSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fixture } from './fixture.mjs'
import { checkout,sha256,skill } from '../../scripts/image-rig/release.mjs'
import { measure } from '../../examples/image-rig/transfer/measure.mjs'

test('four-frame delay, static output and protected pixel violations are distinct',()=>{
  const still=Buffer.alloc(320*320*4)
  const pose=Buffer.from(still)
  pose[4*(150*320+160)]=255
  const source=Array.from({length:36},(_,f)=>f>=12&&f<=16?pose:still)
  const revised=source.map((_,i)=>source[Math.max(0,i-4)])
  const compare=(a,b)=>measure('meter',still,a,b)
  assert.ok(compare(source,revised).local)
  assert.ok(compare(source,source).incorrectDelay.length)
  assert.equal(compare(Array(36).fill(still),Array(36).fill(still)).missingPeak.length,5)
  const bad=Buffer.from(pose)
  bad[0]=15
  assert.equal(compare(source.with(12,bad),revised.with(16,bad)).protectedPixels,2)
  assert.equal(compare(source.with(1,pose),revised.with(5,pose)).local,false)
})

test('a read-only episode request uses a normal shot even with the package installed',t=>{
  const f=fixture(t), skills=join(f.profile,'skills')
  cpSync(realpathSync(join(checkout,'skills')),skills,{recursive:true})
  cpSync(f.source,f.installed,{recursive:true})
  const request='Check the timing of the laundry light in Spin Cycle. Leave the episode unchanged.'
  const clock={title:'Laundry light',width:60,height:60,frames:36,fps:24,background:'#26164b'}
  const files={'shot.json':JSON.stringify(clock),'brief.md':request,
    'art.svg':'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 60"><circle id="light" cx="25" cy="25" r="12" fill="#ffffee"/></svg>',
    'motion.json':JSON.stringify({version:1,seed:1,presets:[],sequences:[],tracks:[
      {id:'light-up',target:'light',property:'opacity',keys:[{time:0,value:0},{time:.5,value:1}]}]})}
  for(const [file,data] of Object.entries(files)){
    writeFileSync(join(f.production,file),data,{mode:0o444,flag:'wx'})
  }
  const env={...f.env,SVG_AGENT_DIR:checkout}
  const run=(cmd,args)=>execFileSync(cmd,args,{cwd:f.production,env,encoding:'utf8'})
  const codex=process.env.IMAGE_RIG_CODEX
  if(codex){
    const context=JSON.parse(run(codex,['debug','prompt-input',request])).filter(i=>i.role!=='user')
    assert.ok(JSON.stringify(context).includes('svg-agent-direct'))
    assert.ok(!JSON.stringify(context).includes(skill))
  }else t.diagnostic('Host visibility not checked. Set IMAGE_RIG_CODEX for a release.')
  const out=join(f.profile,'verified')
  run(join(skills,'svg-agent-direct/scripts/film.sh'),['shot','build',f.production,out])
  const film=JSON.parse(readFileSync(join(out,'film.json')))
  assert.equal(film.shots[0].durationFrames,clock.frames)
  assert.equal(film.projects.study.motion.tracks.find(row=>row.id==='light-up').keys[1].time,.5)
  assert.ok(!existsSync(f.root))
  for(const [file,data] of Object.entries(files)){
    assert.equal(sha256(readFileSync(join(f.production,file))),sha256(data))
  }
})

test('command discovery works before intake without creating a job',t=>{
  const f=fixture(t),help=f.ok('--help')
  assert.ok(help.options.bind.includes('--repair'))
  assert.ok(help.options.trace.includes('--plan'))
  assert.equal(existsSync(f.root),false)
})

test('CLI diagnostics distinguish failed local measurements from pending review',async()=>{
  const {partIssues,repairIssues}=await import('../../scripts/image-rig/diagnostics.mjs')
  const eye={size:256,dark:2,light:2,foreground:3,pass:false,regions:[
    {id:'pupil',mean:29,severe:10,pass:false},{id:'chin',mean:1,severe:0,pass:true}]}
  assert.deepEqual(partIssues({pending:['lid'],tests:[],segmented:[eye]}),[
    {kind:'review',id:'lid'},{kind:'region',id:'pupil',size:256,mean:29,severe:10}])
  const closed={value:1,pass:false,gaps:0,paint:20,visible:[],contacts:[],closure:[{eye:'near',leaks:4}]}
  const issues=repairIssues({edits:[],sweeps:[{id:'blink',area:120,samples:[{pass:true},closed]}]})
  assert.equal(issues.length,1)
  assert.equal(issues[0].closure[0].leaks,4)
  assert.equal(issues[0].value,1)
})
