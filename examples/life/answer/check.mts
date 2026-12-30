/** Run the full performance without projecting pixels. Test the actual
 * surfaces on every row. Also take a second camera round the contact. */
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {dist} from '../../../src/construction/space.ts'
import {act} from './score.mts'
import {land,free,bells,alternate,frames,fps,direction} from './timeline.mts'
import {revision} from './revision.mts'
import {inspect,landmarks} from './inspect.mts'

const rows=[],bad:unknown[]=[]
const edits=revision({},alternate),{response}=direction(alternate)
let control=0,maxKey=0,maxPalm=0,worst=0,maxWrist=0,pre=Infinity,eye=0,cam=0,delayed=0,keyContacts=0
for(let t=1;t<=frames;t++){
  const s=act(t),main=inspect(s),what=edits.level(t)
  if(!main.ok)bad.push([t,main.problems])
  keyContacts+=main.key.length
  assert.equal(main.brace.length,t<=free?5:0)
  maxKey=Math.max(maxKey,...main.key.flatMap(p=>[p.gap,p.slip]))
  if(t>=land)maxPalm=Math.max(maxPalm,...main.soles.flatMap(p=>[p.gap,p.slip]))
  else pre=Math.min(pre,...main.soles.map(p=>p.gap))
  for(const p of [main.oru,main.ama]){
    worst=Math.max(worst,p.reach)
    maxWrist=Math.max(maxWrist,p.wrists[0]!,p.wrists[1]!)
    eye=Math.max(eye,...p.eyes.map(q=>q.error))
  }
  const clock=response(t)
  if(what!=='none'){
    const b=act(t,{edit:alternate}),alt=inspect(b)
    if(!alt.ok)bad.push(['retake',t,alt.problems])
    assert.deepEqual(b.q.toes,s.q.toes)
    assert.deepEqual(b.q.eye,s.q.eye)
    assert.deepEqual(b.drive,s.drive)
    assert.deepEqual(b.aBeat,s.aBeat)
    assert.deepEqual(b.a.job.pose,s.a.job.pose)
    if(what==='all'){
      cam++
      const markers=landmarks(s),other=landmarks(b)
      control=Math.max(control,...markers.map((p,i)=>dist(p,other[i]!)))
      assert.equal(main.contact,alt.contact)
      assert.deepEqual(s.oBeat,b.oBeat)
    }else{
      delayed++
      assert.equal(b.o.t,clock)
      assert.equal(b.frame.azimuth,s.frame.azimuth)
    }
  }else assert.equal(clock,t)
  rows.push({t,cut:s.frame.id,oru:+s.oBeat.blink.toFixed(3),ama:+s.aBeat.blink.toFixed(3),
     weight:+main.support.toFixed(4),drop:+main.yieldBy.toFixed(5),clock:+clock.toFixed(5),
     azimuth:+main.azimuth.toFixed(4),elevation:+main.elevation.toFixed(4),contact:main.contact,
     gesture:main.location,change:what})
  if(t%60===0)console.log(t,'checked,',bad.length,'flags')
}
const report={frames,fps,bells,method:'Contact distances measured on the final hand and key surfaces in head units. Camera comparison in set coordinates.',
  controls:{changedCameraRows:cam,changedActorRows:delayed,maxMarkerDistance:control,markersPerRow:landmarks(act(land)).length,
    alternate,delayInFrames:174-response(174)},
  contact:{firstRow:land,onGlove:frames+1-land,soleTests:2*(frames+1-land),maxFootGapOrSlip:maxPalm,
    minBeforeLanding:pre,keyContacts,maxKeyGapOrSlip:maxKey,bracedThrough:free,lowPoint:rows[359]!.drop},
  limbs:{maxReachError:worst,maxWristAngle:maxWrist},eyes:{rays:frames*4,maxSolverError:eye},bad}
console.log(JSON.stringify(report))
assert.equal(control,0)
assert.equal(land,bells.at(-1))
assert.equal(cam+delayed,edits.rows)
assert.equal(report.controls.delayInFrames,9)
assert.equal(report.contact.lowPoint,-.246)
assert.ok(worst<1e-7&&maxPalm<1e-7&&maxKey<1e-7&&pre>1e-4&&maxWrist<35)
assert.equal(bad.length,0)
if(process.argv[2])writeFileSync(process.argv[2]!,JSON.stringify({...report,rows},null,2)+'\n',{flag:'wx'})
