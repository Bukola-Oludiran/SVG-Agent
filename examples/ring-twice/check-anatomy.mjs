// Verify the exported exposure drawings, independently of the IK output.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { compileMotion } from '../../src/motion/core.ts'
import { transformPoint, restTransform, svgTargetSpace } from '../../src/motion/spaces.ts'
import { inspectSvg } from '../../src/project/artwork.ts'
import { inspectLimb } from '../../src/characters/limb.ts'
import { spec, frame } from './anatomy.mjs'
import { route, right } from './guided/poses.mjs'
import { K, N, FPS, lean } from './guided/stage.mjs'

const read=file=>JSON.parse(readFileSync(join(process.argv[2],'revised',file)))
const film=read('film.json'), book=read('exposures.json')
const project=film.projects.study
const {byId}=inspectSvg(project.source.text)
const motion=compileMotion(project.motion)
const torso=svgTargetSpace(project.asset,motion,'uniform')
const visible=(layer,f)=>{
 const r=book.layers.find(l=>l.id===layer).ranges.find(r=>f>=r.start&&f<r.end)
 assert.ok(motion.sample(f/FPS).some(s=>s.target===r.drawing&&s.property==='visible'&&s.value===1),r.drawing)
 return byId.get(r.drawing)
}
const local=el=>restTransform(el.getAttribute('transform'))
const origin=el=>transformPoint(local(el),[0,0])
const stats={}
for(const near of [false,true]){
 const rig=spec(near)
 let socketError=0
 const samples=Array.from({length:N},(_,f)=>{
   const source=f<457?f:Math.max(456,f-4)
   const {pose}=frame(source,near)
   const upper=visible(near?'shoulder':'sleeve',f).firstChild
   const front=visible(near?'plant':'swat',f)
   const lower=front.childNodes[1], paw=front.lastChild
   // The first cubic ends at the elbow cross-section in upper sleeve space.
   const width=Number(upper.firstChild.getAttribute('d').split('C')[1].split(' ')[4])
   const shoulder=origin(upper)
   const actual=transformPoint(torso.at(f/FPS),rig.socket).map(n=>n/K)
   socketError=Math.max(socketError,Math.hypot(actual[0]-shoulder[0],actual[1]-shoulder[1]))
   const marks={shoulder,elbow:transformPoint(local(upper),[width,0]),
     lowerStart:origin(lower),wrist:transformPoint(local(lower),origin(lower.lastChild)),handSocket:origin(paw)}
   if(near&&f>=242&&f<=306)assert.deepEqual(marks.handSocket,[389,716])
   if(!near&&f===270)assert.deepEqual(marks.handSocket,[1065,690])
   return {...pose,frame:f,marks}
 })
 const {ok,issues,rows}=inspectLimb(rig,samples)
 assert.ok(ok,JSON.stringify(issues.slice(0,4)))
 assert.ok(socketError<=rig.tolerance,'torso socket drift '+socketError)
 const peak=Math.max(...rows.map(({upper,lower})=>Math.max(Math.abs(upper-rig.lengths[0]),Math.abs(lower-rig.lengths[1]))))
 stats[near?'brace':'swat']={frames:rows.length,peak,socketError,
  focus:[267,270,273].map(i=>({frame:i,...samples[i].marks,...rows[i]}))}
}
// Replay the M105 independent routes without fabricated depth information.
const legacy=[267,268,269,270,271,272,273].map(f=>{
 const [x,y,,ex,ey]=route(right,f)
 const shift=lean(f)
 return {frame:f,goal:[x,y],torso:{pivot:[0,0],shift:[shift,0],rotation:0},
   marks:{shoulder:[673+shift,593],elbow:[ex,ey],lowerStart:[ex,ey],wrist:[x,y],handSocket:[x,y]}}
})
const before=inspectLimb({...spec(false),socket:[673,593]},legacy)
assert.ok(before.issues.some(i=>i.kind==='lower-length'))
stats.before=[before.rows[0],before.rows.at(-1)]
console.log(JSON.stringify(stats,null,2))
