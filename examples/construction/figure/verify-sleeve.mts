/** Compare the underarm fabric and its body on one set of section rays.
 * This is a check on the connecting patch. For a dressed figure, use
 * construct folds to include the neighbouring surfaces and sleeve cap.
 * Run from the checkout with node --import tsx and an optional JSON path.
 */
import {writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {axilla,example,figurePose,type Axilla} from '../../../src/construction'
import {figureItem,type Side,sides} from '../../../src/construction/pose'
import {type V,add,cross,dist,dot,mix,mul,norm,perpendicular,range,sample,sub,tau} from '../../../src/construction/space'
import {mannequin} from './poses'

const positions=[.25,.29,.34,.40,.50,.56,.61,.67,.72,.75]
const row=(at:(t:number,u:number)=>V)=>sample(18,t=>range(32,j=>at(t,j/32)))
// Frozen earlier rule. It averaged two neighbours in all directions.
function earlier(m:Axilla) {
  return row((t,u)=>{
    const v=m.at(t,u), w=Math.sin(tau*u), side=Math.cos(tau*u)
    const fall=Math.sin(t*Math.PI)**2,relief=Math.exp(-((w/.456)**2))*Math.max(0,side)**2
    const pull=mix(m.at(t,u-.076),m.at(t,u+.076))
    const n=add(mul(m.inward,side),m.front,w)
    return add(mix(v,pull,.74*fall*relief*m.opening),n,fall*(.019+.026*m.opening*relief)*m.s.build)
  })
}

function rays(m:Axilla,t:number) {
  const o=m.sideLine(t),axis=norm(sub(m.sideLine(t+.015),m.sideLine(t-.015)))
  const x=perpendicular(axis,mul(m.front,-1)),r=cross(axis,x)
  const y=dot(r,sub(o,m.at(t,.5)))>=0?r:mul(r,-1)
  const toPlane=(p:V):V=>{
    const v=sub(p,o)
    return [dot(v,x),dot(v,y),dot(v,axis)]
  }
  // Intersect rays with both triangles of each quad. Each ray runs
  // along local y, at fixed x and z=0 in the same frame for all meshes.
  const spacing=.224*m.s.build/48
  return (skin:V[][])=>{
    const result=new Float64Array(97).fill(-Infinity)
    function triangle(a:V,b:V,c:V){
      if(Math.min(a[2],b[2],c[2])>0||Math.max(a[2],b[2],c[2])<0)return
      const u=sub(b,a),v=sub(c,a),det=u[0]*v[2]-v[0]*u[2]
      if(Math.abs(det)<1e-12)return
      for(let i=0;i<result.length;i++){
        const x=spacing*(i-48)-a[0]
        const l=(x*v[2]+a[2]*v[0])/det,k=(-x*u[2]-a[2]*u[0])/det
        if(l< -1e-8||k< -1e-8||l+k>1+1e-8)continue
        result[i]=Math.max(result[i]!,a[1]+l*u[1]+k*v[1])
      }
    }
    let last=skin[0]!.map(toPlane)
    for(const strip of skin.slice(1)) {
      const next=strip.map(toPlane)
      for(let j=0;j<32;j++){
        const k=(j+1)%32
        triangle(last[j]!,last[k]!,next[k]!)
        triangle(last[j]!,next[k]!,next[j]!)
      }
      last=next
    }
    return result
  }
}
const counts=()=>({intersectingSections:0,below:0,missing:0,worst:0,maxGap:0})
const scan={positions,poses:0,sections:0,rays:0,epsilon:1e-6,before:counts(),after:counts()}
function inspect(m:Axilla){
  const body=m.skin(),before=earlier(m),after=row(m.gusset)
  scan.poses++
  for(const at of positions){
    const render=rays(m,at),skin=render(body)
    const assess=(cloth:Float64Array,tally:ReturnType<typeof counts>)=>{
      const old=tally.below
      skin.forEach((y,i)=>{
        if(!Number.isFinite(y))return
        const z=cloth[i]!
        if(!Number.isFinite(z)){tally.missing++;return}
        if(z<y-scan.epsilon)tally.below++
        tally.worst=Math.min(tally.worst,z-y)
        tally.maxGap=Math.max(tally.maxGap,z-y)
      })
      if(tally.below>old)tally.intersectingSections++
    }
    scan.sections++
    scan.rays+=skin.filter(Number.isFinite).length
    assess(render(before),scan.before)
    assess(render(after),scan.after)
  }
}
const styles=['female','male','neutral'] as const
const reach=example('key-flight').plan.items.find(p=>p.id==='oru')
inspect(axilla(figurePose(figureItem.parse(reach)),'left'))
for(const style of styles)for(const side of sides)
for(const plane of [-30,0,15,30,53,75,90,104])
for(const elevation of [65,82,90,108,120,133,146,156,168,177]){
  const arm={raise:{elevation,plane},shrug:side==='left'?.016:.1,bend:23,swivel:12}
  const pose=mannequin(style,{[side+'Arm']:arm,lean:-23,ribTilt:18,twist:-18})
  inspect(axilla(figurePose(figureItem.parse(pose)),side))
}
assert.equal(scan.sections,4810)
assert(scan.before.below>0&&scan.rays>400000)
assert.equal(scan.after.missing,0)
assert.equal(scan.after.below,0)
console.log(scan)

const motion={poses:0,comparisons:0,maxStep:0,maxOffsetChange:0,maxOffset:0}
function move(side:Side,style:typeof styles[number],plane:number){
  let previous:{skin:V;cloth:V}[]|undefined
  for(let elevation=0;elevation<=180;elevation+=2){
    const arm={raise:{elevation,plane},bend:21,swivel:29,shrug:side==='left'?0:.12}
    const pose=mannequin(style,{[side+'Arm']:arm,forward:12,lean:-8,ribTilt:23,twist:36})
    const a=axilla(figurePose(figureItem.parse(pose)),side)
    const now=[.21,.32,.44,.50,.62,.704,.78].flatMap(t=>
      [-.105,-.0625,0,.0625,.105].map(u=>({skin:a.at(t,u),cloth:a.gusset(t,u)})))
    motion.poses++
    for(const [i,p] of now.entries()){
      motion.maxOffset=Math.max(motion.maxOffset,dist(p.skin,p.cloth))
      const last=previous?.[i]
      if(!last)continue
      motion.comparisons++
      motion.maxStep=Math.max(motion.maxStep,dist(p.cloth,last.cloth))
      motion.maxOffsetChange=Math.max(motion.maxOffsetChange,dist(sub(p.cloth,p.skin),sub(last.cloth,last.skin)))
    }
    previous=now
  }
}
for(const style of styles)for(const side of sides)
for(const plane of [-40,-17,0,26,53,76,90,104,115])move(side,style,plane)
assert.equal(motion.comparisons,170100)
assert(motion.maxStep<.04&&motion.maxOffsetChange<.02&&motion.maxOffset<.21)
console.log(motion)
if(process.argv[2])writeFileSync(process.argv[2],JSON.stringify({scan,motion},null,2)+'\n')
