/** Check 3D contact and joint identities independently of the camera.
 * Use the compiled facets so a missing bank cannot pass by having
 * the correct drawing guides. Run from the repository root with tsx. */
import assert from 'node:assert/strict'
import {writeFileSync} from 'node:fs'
import {figurePose,limbAcross,axilla,prepareDrawing,shoulderFrame,bladeSection} from '../../../src/construction'
import {figureItem} from '../../../src/construction/pose'
import {type V,dot,sub,add,cross,dist,mix,norm} from '../../../src/construction/space'
import {mannequin,lens} from './poses'
import type {MeshRecord} from '../../../src/construction/surface-ink'

function inside(m:MeshRecord,p:V) {
  // Odd crossing count along a non-axial ray avoids ring boundaries.
  const ray:V=[.31927,.18691,.71543]
  let crossings=0
  for(const f of m.triangles){
    const a=m.vertices[f[0]!]!,b=m.vertices[f[1]!]!,c=m.vertices[f[2]!]!
    if(a[2]<p[2]&&b[2]<p[2]&&c[2]<p[2])continue
    const u=sub(b,a),v=sub(c,a),h=cross(ray,v),d=dot(h,u)
    if(Math.abs(d)<1e-12)continue
    const w=sub(p,a),s=dot(h,w)/d
    if(s<0||s>1)continue
    const q=cross(w,u),t=dot(ray,q)/d
    if(t>=0&&s+t<=1&&dot(v,q)/d>1e-8)crossings++
  }
  return crossings%2===1
}
const before={spine:0,inner:0,blade:0}
let bladePoints=0,raises=0,targets=0,junctions=0,minAxis=1,maxTurn=0,maxWrist=0,minHollow=Infinity
const templates=['female','male'] as const
for(const template of templates)for(const side of ['left','right'] as const){
  for(const plane of [-39,0,23,52,90,111]){
    let prev:V|undefined
    for(let elevation=0;elevation<=180;elevation+=2){
      const reach=(options:object)=>figurePose(figureItem.parse(mannequin(template,{
         [side+'Arm']:options,twist:20,ribTilt:-17,lean:9,forward:11})))
      const pose=reach({raise:{plane,elevation},bend:51,swivel:-29})
      const c=pose.limbs[side].cap!
      const a=axilla(pose,side),x=limbAcross(pose,side,true)
      assert(Math.abs(c.elevation-elevation)<1e-7)
      assert(Math.abs(dist(c.medial,c.acromion)-c.bar)<1e-9)
      if(elevation>=95&&plane<=90){
        const deep=dot(sub(mix(a.crest(.5),a.crest(.5,false)),a.pit),a.inward)
        minHollow=Math.min(minHollow,deep)
        assert(deep>.032)
      }
      if(prev)minAxis=Math.min(minAxis,dot(prev,x))
      prev=x
      if(elevation%10===0){
        const {arm}=pose.limbs[side]
        const pole=add(arm.joint,norm(sub(arm.joint,mix(arm.root,arm.tip,.55))))
        const ik=reach({reach:{target:arm.tip,pole}})
        const u=ik.limbs[side]
        maxTurn=Math.max(maxTurn,Math.abs(axilla(ik,side).elevation-u.cap!.elevation))
        maxWrist=Math.max(maxWrist,u.arm.residual)
        targets++
      }
      raises++
    }
  }
}
assert(maxWrist<1e-5&&maxTurn<.001&&minAxis>.999)
console.log({raises,targets,maxWrist,maxTurn,minAxis,minHollow})

for(const template of templates)for(const plane of [0,29,60,90])for(const elevation of [41,66,81,90,99,117,126,144,153,168,180]){
  const raise={raise:{plane,elevation},bend:12}
  const actor=mannequin(template,{leftArm:raise,rightArm:raise})
  const pose=figurePose(figureItem.parse(actor))
  const meshes=new Map<string,MeshRecord>()
  const plan={...lens(actor,23),layers:['values'],spot:undefined,light:{mode:'flat'}}
  prepareDrawing(plan,undefined,undefined,m=>{
      if(/-trunk$|-arm-(limb|axilla)$/.test(m.key))meshes.set(m.key,m)
  })
  const trunk=meshes.get('model-trunk')!
  for(const side of ['left','right'] as const){
     const key='model-'+side+'-arm-'
     const arm=meshes.get(key+'limb')!,web=meshes.get(key+'axilla')!
     assert(arm&&web&&trunk)
     const a=web.vertices.at(-2)!,b=web.vertices.at(-1)!
     const details=[template,plane,elevation,side].join('/')
     // The hinge surface starts inside the cage and ends inside the arm.
     const cap=pose.limbs[side]!.cap!
     // Evaluate the free triangle at the same clavicle and elevation.
     const free=shoulderFrame(pose.girdle,pose.dimensions.shoulders,pose.dimensions.build,
        side==='left'?1:-1,{...raise,spread:0,swing:0,shrug:0})
     assert(dist(cap.acromion,free.acromion)<1e-8)
     for(const k of ['spine','inner','blade'] as const){
        if(inside(trunk,free[k]))before[k]++
        assert(inside(trunk,cap[k]),details+' scapula '+k)
        bladePoints++
     }
     assert(inside(trunk,a),details+' chest')
     assert(inside(arm,b),details+' shaft')
     junctions++
  }
}
console.log({junctions,contacts:2*junctions,before,bladePoints})

let cuts=0,minRibs=Infinity,minSkin=Infinity
for(const template of ['female','male','neutral'] as const)for(const plane of [-30,0,38,68,90])
 for(const shrug of [-.2,-.15,0,.25,.4])for(let elevation=0;elevation<=180;elevation+=10){
   const side=cuts%2?'left':'right'
   const actor=mannequin(template,{[side+'Arm']:{raise:{plane,elevation},shrug},twist:27,lean:-9,ribTilt:11,forward:18})
   const pose=figurePose(figureItem.parse(actor))
   const cut=bladeSection(pose,side)
   assert(cut.covered,[template,side,plane,shrug,elevation,JSON.stringify(cut.clearance)].join('/'))
   for(const q of [...cut.skin,...cut.ribs])assert(Math.abs(dot(sub(q,cut.tip),cut.axis))<.00015)
   minRibs=Math.min(minRibs,cut.clearance.ribs)
   minSkin=Math.min(minSkin,cut.clearance.skin)
   cuts++
 }
console.log({cuts,minRibs,minSkin})
// Independent of the mesh crossings above. Probe the parameter range
// of the studio against the continuous approximation of the back.
// Record the distance between samples, so an abrupt jump in a
// landmark cannot pass just because both endpoints are inside.
let poses=0,steps=0,maxRadius=0,minDepth=Infinity,maxStep=0
for(const model of ['female','neutral','male'] as const)for(const plane of [-30,0,20,50,70,90,110])
 for(const shrug of [-.15,0,.125,.25]){
  let last:V[]=[]
  for(let elevation=0;elevation<=180;elevation+=2){
    const actor=mannequin(model,{leftArm:{raise:{plane,elevation},shrug,bend:56},twist:16,ribTilt:12,lean:9})
    const pose=figurePose(figureItem.parse(actor)),c=pose.limbs.left.cap!
    const a=axilla(pose,'left'),m=c.contact!
    const pts=[c.inner,c.blade,c.shoulder,a.pit]
    maxRadius=Math.max(maxRadius,m.upper,m.spine,m.tip)
    const deep=dot(sub(mix(a.crest(.5),a.crest(.5,false)),a.pit),a.inward)
    if(elevation>=90)minDepth=Math.min(minDepth,deep)
    if(last.length){
      for(const [i,p] of pts.entries())maxStep=Math.max(maxStep,dist(p,last[i]!))
      steps++
    }
    last=pts
    poses++
  }
}
const sweep={poses,steps,maxRadius,minDepth,maxStep}
console.log(sweep)
assert(poses===7644&&maxRadius<1&&minDepth>0&&maxStep<.02)
if(process.argv[2]){
  const free=before.spine+before.inner+before.blade
  const data={
    motion:{raises,targets,maxWrist,maxTurn,minAxis,minHollow},sweep,
    joins:{junctions,contacts:2*junctions},
    blade:{freeByLandmark:before,free,seated:bladePoints,tested:3*junctions},
    transverse:{cuts,minRibs,minSkin}
  }
  writeFileSync(process.argv[2],JSON.stringify(data,null,2)+'\n')
}
