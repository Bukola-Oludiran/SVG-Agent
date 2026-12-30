/** Measure the effect of a different split between two limb segments.
 * No mesh, rig software, camera fitting, or reference pose is required. */
import {readFileSync,writeFileSync,statSync} from 'node:fs'
import {example} from '../../src/construction/library.ts'
import {figureItem,sides} from '../../src/construction/pose.ts'
import {forcePose} from '../../src/construction/force/pose.ts'
import {benchMotion,listenMotion,listening,timing} from '../../src/construction/force/timing.ts'
import {measureMPFB,segmentLengths} from '../../src/construction/force/segments.ts'
import {dist,type V} from '../../src/construction/space.ts'
import {createHash} from 'node:crypto'

if(process.argv.length!==4)throw Error('Specify rig.default.json and an unused report path.')
const info=statSync(process.argv[2]!)
if(!info.isFile()||info.size>1048576)throw Error('Use the standard rig JSON up to 1 MiB.')
const file=readFileSync(process.argv[2]!)
const segments=measureMPFB(JSON.parse(file.toString()))
const rows=[]
for(const id of ['oru-ready','ama','miro','sena']){
  const actor=figureItem.parse(example(id).plan.items[0])
  const ref={...actor,segments}
  const first=segmentLengths(actor),last=segmentLengths(ref)
  if(Math.abs(first.forearm+first.upperArm-last.forearm-last.upperArm)>1e-9||
     Math.abs(first.thigh+first.shin-last.thigh-last.shin)>1e-9)throw Error('Unexpected change in total length.')
  for(const side of sides)for(const beat of ['listen','bench']){
    const hear=beat==='listen',clock=hear?listenMotion:benchMotion
    const standard=clock(actor,{side}),test=clock(ref,{side})
    const frames=hear?listening.frames:timing.frames
    let start:V[]|undefined
    let dropped=0
    const samples:Record<'frame'|'elbow'|'knee'|'shoulder'|'wrist'|'ankle'|'drift'|'residual',number>[]=[]
    for(let n=0;n<frames;n++){
      const a=forcePose(actor,standard(n).request),b=forcePose(ref,test(n).request)
      const landmarks=['Elbow','Wrist','Shoulder','Knee','Ankle'] as const
      const shift=(joint:typeof landmarks[number])=>dist(a.space.point(a.pose.joints[side+joint]!),
        b.space.point(b.pose.joints[side+joint]!))/actor.scale
      const fixed=['leftHeel','leftBall','rightHeel','rightBall',...(hear?[]:[side+'Wrist'])]
        .map(k=>b.space.point(b.pose.joints[k]!))
      start??=fixed
      const drift=Math.max(...fixed.map((p,i)=>dist(p,start![i]!)))/actor.scale
      const residual=Math.max(a.error,b.error)
      if(!Number.isFinite(drift+residual)||drift>1e-6||residual>1e-6||(!hear&&!b.support.bearing?.aligned))dropped++
      samples.push({frame:n,elbow:shift('Elbow'),knee:shift('Knee'),shoulder:shift('Shoulder'),
        wrist:shift('Wrist'),ankle:shift('Ankle'),drift,residual})
    }
    const max=(name:keyof typeof samples[number])=>Math.max(...samples.map(t=>t[name]))
    const key=hear?61:44
    rows.push({id,side,beat,frames,dropped,maxDrift:max('drift'),maxMiss:max('residual'),
      maxElbow:max('elbow'),maxKnee:max('knee'),key:samples[key]})
  }
}
const result={
 method:'Distance in 3D between corresponding stage joints after solving each figure. Distances in head lengths. Only the segment shares change. Gaze, timing and total reach stay fixed. Motion has no ground-truth poses.',
 sourceSha256:createHash('sha256').update(file).digest('hex'),
 control:{forearmShare:149/327,shinShare:.49},reference:segments,
 comparisons:rows.reduce((n,r)=>n+r.frames,0),dropped:rows.reduce((n,r)=>n+r.dropped,0),rows,
}
writeFileSync(process.argv[3]!,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(result.comparisons,'frame pairs,',result.dropped,'misses.')
if(result.dropped)throw Error('Inspect the affected contacts in the report.')
