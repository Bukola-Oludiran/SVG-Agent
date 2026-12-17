import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fixture } from './fixture.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'
import { drawing, prepare, recipe, restore } from '../../scripts/image-rig/surfaces.mjs'
import { sweepCoverage, closedLeaks, without, inspectPlate } from '../../scripts/image-rig/coverage.mjs'
import { inspectJoints } from '../../scripts/image-rig/joints.mjs'
import { reach, technician } from '../../examples/image-rig/tech.mjs'

function study() {
  const rows=['back','white','pupil','lid'].map(id=>({id,body:''}))
  rows[0].body='<path fill="#ffcc44" d="M0 0H64V64H0Z"/>'
  const svg=drawing(64,rows)
  const manifest={size:64,geometry:sha256(svg),parts:rows.map(g=>({id:g.id,geometry:sha256(g.body)}))}
  const plan=recipe.parse({version:1,geometry:manifest.geometry,patches:[
    {id:'iris',op:'eye',white:'white',pupil:'pupil',lid:'lid',box:[4,4,56,56],
     globe:'M10 32C10 4 54 4 54 32C54 60 10 60 10 32Z',
     open:[4,16,24,15,40,15,60,16],closed:[4,34,24,43,40,43,60,34],
     iris:[32,29],radii:[6,8],ink:'#101010',cream:'#fffbee',gold:'#ffaa22',width:3}
  ],sweeps:[{id:'blink',kind:'blink',targets:['lid'],support:['back'],values:[0,.33,.66,1]}]})
  return {svg,manifest,plan,art:prepare(svg,manifest,plan)}
}

test('the closed lid hides every underlying eye pixel and removal exposes the fault',()=>{
  const {art,plan,manifest}=study()
  const {result,frames,overlay}=sweepCoverage(art,plan,manifest,plan.sweeps[0])
  assert.ok(result.pass&&result.area>0)
  assert.match(overlay,/#44f4de/)
  assert.equal(result.samples.at(-1).closure[0].leaks,0)
  assert.ok(closedLeaks(64,without(frames.at(-1),['lid']),plan.patches)[0].leaks>100)
  const missing=sweepCoverage({groups:without(art.groups,['back'])},plan,manifest,plan.sweeps[0])
  assert.equal(missing.result.pass,false)
  assert.match(missing.overlay,/#ff2250/)
})

test('protected comparison, source identity and undo are independent of the pose test',()=>{
  const {art,plan,manifest,svg}=study()
  assert.equal(art.history[0].pass,true)
  assert.equal(drawing(64,restore(64,art.groups,art.history)),svg)
  assert.throws(()=>restore(64,art.original,art.history),/stale/)
  assert.throws(()=>prepare(svg+' ',manifest,plan),/Wrong source/)
  plan.patches[0].box=[14,14,29,29]
  const edit=prepare(svg,manifest,plan).history[0]
  assert.equal(edit.pass,false)
  assert.ok(edit.outside>0&&edit.composite.outside>0)
  plan.patches[0].globe='M0 0"/><image/>'
  assert.throws(()=>recipe.parse(plan))
})

test('a lost pupil, incomplete closure, and unregistered controls cannot pass',()=>{
  const {art,plan,manifest}=study()
  const run=options=>sweepCoverage(art,plan,manifest,{...plan.sweeps[0],...options})
  assert.throws(()=>run({values:[0,.5]}),/complete closure/)
  assert.throws(()=>run({targets:['ghost']}),/Invalid sweep/)
  assert.throws(()=>run({support:['lid']}),/Invalid sweep/)
  const look=run({kind:'gaze',targets:['pupil'],axis:[1,0],values:[0,2,50]})
  assert.equal(look.result.pass,false)
  assert.deepEqual(look.result.samples.at(-1).visible,[0])
  const plate=inspectPlate(64,art.groups,{hide:['lid'],regions:[
    {id:'old-ink',box:[30,29,4,4],color:'#ffcc44',tolerance:1}]})
  assert.equal(plate.result.checks[0].gaps,16)
})

test('turn and reach preserve all contacts while a second bend fails with the same pivots',()=>{
  for(const t of [0,.5,1]) {
    const {result,history}=reach(t)
    assert.ok(result.pass&&result.matched&&!result.control.pass)
    assert.ok(result.contacts.every(c=>c.total===c.count))
    assert.ok(history.every(h=>h.outside===0&&h.composite.outside===0))
  }
  const {manifest,rows,strips,patches}=technician(.5)
  const {groups}=prepare(drawing(900,rows),manifest,{geometry:manifest.geometry,patches})
  const check=rows=>inspectJoints(900,rows,strips).tests.filter(t=>!t.pass).map(t=>t.id)
  assert.deepEqual(check(without(groups,['neck','nose-backing','wrist'])),['jaw','collar','nose','cuff','hand'])
  const cuff=groups.find(g=>g.id==='cuff')
  assert.deepEqual(check([cuff,...groups.filter(g=>g!==cuff)]),['cuff'])
})

test('isolated repair CLI verifies the parts run, publishes proofs and refuses overwrite',t=>{
  const f=fixture(t),key='test/v1'
  const {dir}=f.ok('init',key,'--mode','import','--use','prop')
  f.ok('ingest',key,'--file',f.png)
  f.ok('accept',key,'--hash',sha256(readFileSync(f.png)))
  const folder=join(dir,'parts','review')
  mkdirSync(folder,{recursive:true})
  const {manifest,plan,svg}=study()
  const file=join(f.production,'plan.json')
  const parts=join(folder,'parts.json')
  const metadata={...manifest,key,source:sha256(readFileSync(f.png)),run:'review',pending:[],pass:true}
  writeFileSync(file,JSON.stringify(plan))
  writeFileSync(join(folder,'rest.svg'),svg)
  const args=['repair',key,'--parts','review','--plan',file,'--run']
  writeFileSync(parts,JSON.stringify({...metadata,pass:false}))
  assert.match(f.fail(...args,'trial').error,/reviewed/)
  writeFileSync(parts,JSON.stringify(metadata))
  const {pass,path,status}=f.ok(...args,'trial')
  assert.ok(pass)
  assert.equal(status,'inferred')
  assert.equal(readFileSync(join(path,'restored.svg'),'utf8'),svg)
  assert.ok(readFileSync(join(path,'review.html'),'utf8').includes('Review pending'))
  assert.equal(JSON.parse(readFileSync(join(path,'coverage.json'))).sweeps[0].samples.length,4)
  assert.match(f.fail(...args,'trial').error,/exists/)
  f.fail(...args,'../outside')
  writeFileSync(join(folder,'rest.svg'),svg+' ')
  assert.match(f.fail(...args,'another').error,/reviewed/)
})
