/** Measure the construction separately from the encoded frames. 
 * Use the same frame number and controls as the film and the still maker. */
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {dist} from '../../../src/construction/space.ts'
import {act} from './scene.mts'
import {alternate,frames,fps,shots} from './timeline.mts'
import {revision} from './revision.mts'
import {inspect,ranges} from './inspect.mts'
import {oru,ama} from './crossing.mts'

const edits=revision({},alternate)
const rows=[],bad:unknown[]=[]
const contacts=new Set<number>(),held=new Set<string>()
const history=ranges.map(({land,leave})=>({land,leave,frames:0,max3D:0,maxPixels:0,retake3D:0,retakePixels:0}))
let maxKey=0,reach=0,maxWrist=0,eye=0,keyContacts=0,rays=0
let gap=0,slip=0,screen=0,bearings=0,inFrame=0,tests=0,other=Infinity,stretch=0
let marks=0,drift=0,paired=0
for(let t=1;t<=frames;t++){
  const s=act(t),main=inspect(s),what=edits.level(t)
  if(!main.ok)bad.push([t,main.problems])
  const fresh=what==='none'?s:act(t,{edit:alternate})
  const b=what==='none'?main:inspect(fresh)
  if(what!=='none')tests++
  if(!b.ok)bad.push([t,'alternate',b.problems])
  assert.equal(b.cut,main.cut)
  assert.equal(b.touch,main.touch)
  stretch=Math.max(stretch,main.stretch,b.stretch)
  const a=s.pair,d=fresh.pair
  if(a&&d){
    paired++
    keyContacts+=main.key.length
    maxKey=Math.max(maxKey,...main.key.flatMap(p=>[p.gap,p.slip]))
    // Mark the ankle, heel and toe of each foot, including the swing.
    for(const side of ['a','o'] as const){
      for(const shoe of ['left','right'] as const){
        const x=a[side].m,y=d[side].m
        for(const end of ['ankle','heel','toe'] as const){
          const q=x.place.world(x.feet[shoe][end]),r=y.place.world(y.feet[shoe][end])
          drift=Math.max(drift,dist(q,r))
          marks++
        }
      }
    }
    drift=Math.max(drift,dist(a.bow,d.bow))
    marks++
    for(const p of main.people){
      reach=Math.max(reach,p.reach)
      maxWrist=Math.max(maxWrist,p.wrist)
      eye=Math.max(eye,...p.eyes.map(q=>q.error))
      rays+=p.eyes.length
      if(t>=(p.actor==='oru'?oru:ama).flatAt)assert.equal(p.loads.length,4)
      for(const q of p.loads){
        bearings++
        if(q.visible)inFrame++
        held.add(p.actor+'-'+q.print)
        gap=Math.max(gap,q.gap)
        slip=Math.max(slip,q.slip)
        screen=Math.max(screen,q.pixels)
      }
    }
  }
  if(main.touch){
    const punch=history.find(p=>t>=p.land&&t<=p.leave)!
    punch.frames++
    punch.max3D=Math.max(punch.max3D,main.miss!)
    punch.maxPixels=Math.max(punch.maxPixels,main.pixels!)
    punch.retake3D=Math.max(punch.retake3D,b.miss!)
    punch.retakePixels=Math.max(punch.retakePixels,b.pixels!)
    contacts.add(t)
  }else if(main.miss!==undefined)other=Math.min(other,main.miss,b.miss!)
  rows.push({t,shot:main.cut,contact:main.touch,tip:main.tip,seat:main.goal,offset:main.pixels,minute:main.minute,
    wrist:main.people[1]?.wrist,support:main.people.map(p=>p.loads.map(x=>x.side+'.'+x.end)),eye:main.eye,scope:what})
  if(t%120===0)console.log(t,'checked,',bad.length,'flags')
}
const report={frames,fps,shots:shots.length,method:'Inspect each animated setup. Measure active heel and toe pivots against world marks. Measure the three key pads against the metal and fingertip surfaces. Solve the bill in target coordinates, then compare the two projections independently. Report contact in local model units and in a 1920 px wide camera.',
  controls:{alternateRows:tests,marks,maxDrift:drift,alternate},contact:{paired,keyContacts,maxKeyGapOrSlip:maxKey,
    visits:history,total:contacts.size,minimumOtherDistance:other,prints:held.size,bearings,inFrame,maxVerticalGap:gap,maxSlip:slip,maxProjectionErrorAt1920:screen},
  limbs:{maxReachError:reach,maxWristAngle:maxWrist,maxLinkStretch:stretch},eyes:{rays,maxSolverError:eye},bad}
console.log(JSON.stringify(report))
assert.equal(tests,edits.rows)
assert.equal(marks,13*paired)
assert.equal(drift,0)
assert.ok(other>1e-7&&stretch<1e-7&&reach<1e-7&&maxKey<1e-7&&maxWrist<42)
assert.equal(keyContacts,3*paired)
assert.equal(contacts.size,24)
assert.ok(history.every(p=>p.frames===p.leave-p.land+1&&p.max3D<1e-7&&p.maxPixels<.001))
assert.ok(gap<1e-7&&slip<1e-7&&inFrame>100&&screen<.001)
assert.equal(bad.length,0)
if(process.argv[2])writeFileSync(process.argv[2]!,JSON.stringify({...report,rows},null,2)+'\n',{flag:'wx'})
