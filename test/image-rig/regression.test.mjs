import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { cpSync,mkdirSync,readFileSync,realpathSync,rmSync,writeFileSync } from 'node:fs'
import { execFileSync,spawnSync } from 'node:child_process'
import { fixture } from './fixture.mjs'
import { checkout,sha256 } from '../../scripts/image-rig/release.mjs'
import { digest,errorMap,anomalies } from '../../scripts/image-rig/regression.mjs'
import { continuity } from '../../examples/image-rig/continuity/plan.mjs'
import { edits,verifyLocked,compile } from '../../examples/image-rig/continuity/revisions.mjs'
import { selected } from '../../examples/image-rig/night-shift/design.mjs'

test('a faulty optional command cannot write to the production workspace',t=>{
  const f=fixture(t)
  const file=join(f.repo,'scripts/image-rig/cli.mjs')
  const original=sha256(readFileSync(f.png))
  writeFileSync(file,"import {writeFileSync} from 'node:fs';writeFileSync("+JSON.stringify(f.png)+",'changed')")
  const result=spawnSync(join(f.source,'scripts/image-rig.sh'),['init','sample/v1'],{env:f.env,encoding:'utf8'})
  assert.notEqual(result.status,0)
  assert.match(result.stderr,/ERR_ACCESS_DENIED/)
  assert.equal(sha256(readFileSync(f.png)),original)
})

test('a standard exported shot rebuilds before, during and after installation',t=>{
  const f=fixture(t)
  cpSync(realpathSync(join(checkout,'skills')),join(f.profile,'skills'),{recursive:true})
  const build=name=>{
    const out=join(f.production,name)
    execFileSync(join(f.profile,'skills/svg-agent-direct/scripts/film.sh'),['shot','build',f.production,out],
      {env:{...f.env,SVG_AGENT_DIR:checkout},cwd:f.production})
    return ['art.svg','motion.json','film.json','project.json'].map(file=>sha256(readFileSync(join(out,file))))
  }
  writeFileSync(join(f.production,'art.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="60" height="60" viewBox="0 0 60 60"><circle id="dot" cx="15" cy="25" r="10"/></svg>')
  writeFileSync(join(f.production,'shot.json'),JSON.stringify({width:60,height:60,frames:48,fps:24,title:'Recovery',background:'#000000'}))
  writeFileSync(join(f.production,'motion.json'),JSON.stringify({version:1,seed:1,presets:[],sequences:[],tracks:[
    {id:'slide',target:'dot',property:'x',keys:[{time:0,value:0},{time:1,value:16}]}]}))
  const before=build('before')
  cpSync(f.source,f.installed,{recursive:true})
  assert.deepEqual(build('during'),before)
  rmSync(f.installed,{recursive:true})
  assert.deepEqual(build('after'),before)
})

test('local pixel changes, one-frame glitches and reversals are independent',()=>{
  const a=Buffer.alloc(12),b=Buffer.from(a)
  b[3]=b[11]=255
  const d=errorMap(a,b,3,[[0,0,1,1]])
  assert.equal(d.protectedPixels,1)
  assert.equal(d.drift,2)
  const rows=[0,8,0].map(x=>({hash:x,xy:[x,0],cut:'room'}))
  assert.deepEqual(anomalies(rows),{isolated:[1],reversals:[1]})
  rows[2].cut='street'
  assert.deepEqual(anomalies(rows),{isolated:[],reversals:[]})
})

test('the front view is independent and four edits can be undone',t=>{
  const f=fixture(t)
  const job=join(f.production,'job')
  mkdirSync(join(job,'traces/sheet'),{recursive:true})
  writeFileSync(join(job,'job.json'),JSON.stringify({source:{sha256:sha256(selected())}}))
  writeFileSync(join(job,'traces/sheet/static.svg'),'<svg/>')
  const p=continuity(job)
  const ref={cuts:digest(p.cuts),version:digest(p)}
  verifyLocked(p,ref)
  const broken=structuredClone(p)
  broken.cuts[1].frame++
  assert.throws(()=>verifyLocked(broken,ref),/cut changed/)
  const erased=structuredClone(p)
  const group=erased.groups.find(g=>g.id==='features-base')
  group.body=group.body.replace(/<g id="front-rest-left-eye">.*?<\/g>/,'')
  assert.throws(()=>verifyLocked(erased,ref),/Missing or duplicate/)
  const result=edits(p)
  for(const edit of Object.values(result)){
    assert.equal(digest(edit.rollback()),ref.version)
    assert.deepEqual(compile(edit.plan).shots,compile(p).shots)
  }
  result.hand.plan.cuts[0].x++
  assert.throws(()=>result.hand.rollback(),/Stale/)
  assert.equal(digest(p),ref.version)
})
