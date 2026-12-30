/** Rehearse the whole take, then check the retake and a camera-only
 * change. Contact is evaluated against skin, brass and moving treads. */
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import type {Foot} from '../../../src/construction/winding/step.ts'
import {dist} from '../../../src/construction/space.ts'
import {act} from './score.mts'
import {alternate,frames,fps,lift,worldTime} from './timeline.mts'
import {oruRun,amaRun,exposure} from './route.mts'
import {water} from './flight.mts'
import {revision} from './revision.mts'
import {inspect,landmarks} from './inspect.mts'

function sameSole(a:Foot,b:Foot){
  const {at:place,...old}=a
  const {at:again,...fresh}=b
  assert.deepEqual(fresh,old)
  assert.deepEqual(place(.18,0,.53),again(.18,0,.53))
}
const rows=[],bad:unknown[]=[]
const edits=revision({},alternate),camera={orbit:alternate.orbit,height:alternate.height}
const lens=revision({},camera)
let control=0,maxKey=0,maxPalm=0,worst=0,maxWrist=0,post=Infinity,eye=0,cam=0,keyContacts=0
let gap=0,slip=0,screen=0,bearings=0,inFrame=0,tests=0,markers=0
const held=new Set<string>(),wet:{t:number,depth:number}[]=[]
const jump=[oruRun,amaRun].map((run,i)=>{
  const a=run.steps.find(s=>s.leap)!
  const next=run.steps[a.i+1]!
  return {actor:i?'ama':'oru',lastToe:Math.floor(exposure(a.release)),firstHeel:Math.ceil(exposure(next.t)),
    distance:next.s-a.s,lead:next.side}
})
for(let t=1;t<=frames;t++){
  const s=act(t),main=inspect(s),what=edits.level(t)
  if(!main.ok)bad.push([t,main.problems])
  assert.ok(worldTime(t)>worldTime(t-1)&&Math.abs(exposure(worldTime(t))-t)<1e-5)
  keyContacts+=main.key.length
  maxKey=Math.max(maxKey,...main.key.flatMap(p=>[p.gap,p.slip]))
  if(t<=lift)maxPalm=Math.max(maxPalm,...main.soles.flatMap(p=>[p.gap,p.slip]))
  else post=Math.min(post,...main.soles.map(p=>p.gap))
  for(const p of [main.oru,main.ama]){
    worst=Math.max(worst,p.reach)
    maxWrist=Math.max(maxWrist,p.wrist)
    eye=Math.max(eye,...p.eyes.map(q=>q.error))
    for(const q of p.loads){
      bearings++
      if(q.visible)inFrame++
      held.add(p.id+'-'+q.print)
      gap=Math.max(gap,q.gap)
      slip=Math.max(slip,q.slip)
      screen=Math.max(screen,q.pixels)
    }
    const k=jump.find(x=>x.actor===p.id)!
    if(t===k.lastToe||t===k.firstHeel)assert.ok(p.loads.length>0)
    if(t>k.lastToe&&t<k.firstHeel)assert.equal(p.loads.length,0)
  }
  if(s.kind==='race'){
    const depth=water-s.bird.point.world(s.bird.q.beak)[1]
    if(depth>0)wet.push({t,depth})
    if(what!=='none'){
      const b=act(t,{edit:alternate}),alt=inspect(b)
      if(!alt.ok)bad.push(['retake',t,alt.problems])
      assert.equal(b.kind,'race')
      for(const side of ['left','right'] as const)for(const who of ['o','a'] as const){
        sameSole(s[who].m.feet[side],b[who].m.feet[side])
      }
      assert.deepEqual(b.bird.point.p,s.bird.point.p)
      tests++
    }
    if(lens.level(t)!=='none'){
      const b=act(t,{edit:camera})
      assert.equal(b.kind,'race')
      const here=landmarks(s),other=landmarks(b)
      markers=here.length
      control=Math.max(control,...here.map((p,i)=>dist(p,other[i]!)))
      cam++
    }
  }
  rows.push({t,cut:s.frame.id,time:+s.frame.w.toFixed(5),oru:+main.oru.blink.toFixed(3),ama:+main.ama.blink.toFixed(3),
    glove:t<=lift,oruTile:main.oru.loads[0]?.tile,amaTile:main.ama.loads[0]?.tile,change:what})
  if(t%60===0)console.log(t,'checked,',bad.length,'flags')
}
const report={frames,fps,method:'Lengths in heads. Check each active heel and toe against its original floor mark and the height of the moving tread. Project it through the rig and the set separately. Measure the key and palm against the drawn surfaces.',
  controls:{changedCameraRows:cam,alternateRows:tests,maxMarkerDistance:control,markersPerRow:markers,alternate},
  contact:{gloveThrough:lift,soleTests:2*lift,maxBirdGapOrSlip:maxPalm,minAfterRelease:post,keyContacts,maxKeyGapOrSlip:maxKey,
    wet,jump,prints:held.size,bearings,inFrame,maxVerticalGap:gap,maxSlip:slip,maxProjectionErrorAt1920:screen},
  limbs:{maxReachError:worst,maxWristAngle:maxWrist},eyes:{rays:frames*4,maxSolverError:eye},bad}
console.log(JSON.stringify(report))
assert.equal(control,0)
assert.equal(cam,lens.rows)
assert.equal(tests,edits.rows)
assert.ok(wet.some(q=>q.t===221)&&wet.every(q=>q.depth<.06&&Math.abs(q.t-221)<3))
assert.ok(worst<1e-7&&maxPalm<1e-7&&maxKey<1e-7&&post>1e-5&&maxWrist<42)
assert.equal(keyContacts,3*frames)
assert.ok(gap<1e-7&&slip<1e-7&&inFrame>300&&screen<.001)
assert.equal(bad.length,0)
if(process.argv[2])writeFileSync(process.argv[2]!,JSON.stringify({...report,rows},null,2)+'\n',{flag:'wx'})
