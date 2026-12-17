import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync, writeFileSync } from 'node:fs'
import { fixture } from './fixture.mjs'
import { contactChart,direct,revise } from '../../scripts/image-rig/performance.mjs'
import { evaluateFilm } from '../../scripts/image-rig/handoff.mjs'
import { makePlan } from '../../examples/image-rig/night-shift/plan.mjs'
import { selected,face,views,expressions } from '../../examples/image-rig/night-shift/design.mjs'
import { action,frames } from '../../examples/image-rig/night-shift/acting.mjs'
import { sleeve,shoulder } from '../../examples/image-rig/night-shift/studio.mjs'
import { sha256 } from '../../scripts/image-rig/release.mjs'

test('the original booth design produces two takes on one clock with isolated revisions',t=>{
  const f=fixture(t),key='nia/v1',source=selected()
  writeFileSync(f.png,source)
  const {dir}=f.ok('init',key,'--mode','import','--use','character')
  f.ok('ingest',key,'--file',f.png)
  f.ok('accept',key,'--hash',sha256(source))
  f.ok('trace',key,'--run','sheet')
  const input=makePlan(dir),file=join(f.production,'shot.json')
  const args=['perform',key,'--trace','sheet','--plan',file,'--run','first']
  writeFileSync(file,JSON.stringify({...input,source:'0'.repeat(64)}))
  assert.match(f.fail(...args).error,/another design/)
  writeFileSync(file,JSON.stringify(input))
  const {path,changed}=f.ok(...args)
  assert.equal(changed,51)
  const read=name=>readFileSync(join(path,name),'utf8')
  const a=JSON.parse(read('source/film.json')),b=JSON.parse(read('pickup/film.json'))
  const art=read('source/art.svg')
  assert.equal(art,read('pickup/art.svg'))
  for(const name of ['wrist','drink','catcher','head','phones','mug-shadow'])
    assert.ok(art.includes('id="'+name+'" data-motion-units="document"'))
  for(let i=0;i<frames;i++){
    const sample=evaluateFilm(a,i)
    assert.equal(sample.motionTime,i/24)
    assert.deepEqual(sample,evaluateFilm(b,i))
  }
  const sheet=JSON.parse(read('pickup/exposures.json'))
  const at=(name,time)=>sheet.layers.find(l=>l.id===name).ranges.find(r=>r.start<=time&&r.end>time).drawing
  assert.equal(at('features',20),'front-alert')
  assert.equal(at('features',21),'early-alert')
  assert.equal(at('grip',97),'hook')
  assert.equal(at('grip',106),'release')
  const {motion,exposures}=input.binding
  const bad=structuredClone(input.edit)
  bad.turn.delay=12
  assert.throws(()=>revise(motion,exposures,bad),/hold/)
  bad.turn.delay=4
  bad.grip.start=66
  assert.throws(()=>revise(motion,exposures,bad),/Stale grip/)
  assert.throws(()=>direct({...a,shots:[a.shots[0]]},input.cuts.slice(1)),/frame zero/)
  assert.match(f.fail(...args).error,/exists/)
})

test('support passes from table to both hands to receiver without a blank frame',()=>{
  const points={a:{},b:{},c:{}}
  const first={a:'a',b:'b',start:0,end:3},second={a:'b',b:'c',start:2,end:6}
  const events=contactChart(points,[first,second],6,24).events
  assert.deepEqual(events.map(e=>e.pairs.length),[1,1,2,1,1,1])
  assert.throws(()=>contactChart(points,[first,{...second,start:4}],6,24),/Unsupported frame 3/)
  assert.throws(()=>contactChart(points,[{...second,a:'ghost'}],6,24),/Invalid contact/)
  for(let f=0;f<frames;f++){
    const {cup,giver,taker}=action(f)
    const {wrist,elbow}=sleeve(giver)
    for(const end of [wrist,shoulder])assert.ok(Math.abs(Math.hypot(end[0]-elbow[0],end[1]-elbow[1])-192)<.2)
    if(f>=65&&f<106)assert.deepEqual(giver,cup)
    if(f>=97)assert.ok(Math.hypot(taker[0]-cup[0]-122,taker[1]-cup[1]-81)<.001)
  }
})

test('the nose crossing removes the far eye and closed lids have no pupil paint',()=>{
  for(const v of Object.keys(views))for(const mood of expressions){
    const art=face(v,mood,'check')
    assert.doesNotMatch(art,/NaN|undefined/)
    if(v==='profile')assert.doesNotMatch(art,/check-far/)
    if(mood==='shut')assert.doesNotMatch(art,/check-near|check-far|#ffffff/)
    else assert.match(art,/check-near/)
  }
})
