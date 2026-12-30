/** Refit the three right-hand contact marks when the captain's glove changes.
 * The Gauss–Newton step uses an angle/translation metric. There are more
 * moving joints than constraints. We select the smallest weighted change. */
import {captain} from '../../../src/construction/life/company.ts'
import {axes} from '../../../src/construction/handoff/geometry.ts'
import {articulate,type Joint,type HandSpec} from '../../../src/construction/handoff/hand.ts'
import {gap} from '../../../src/construction/handoff/grip.ts'
import {trailingStuds} from '../../../src/construction/handoff/key.ts'
import {drivers} from '../../../src/construction/winding/grip.ts'
import {sub,lerp,type V} from '../../../src/construction/space.ts'
import {pathToFileURL} from 'node:url'

function solve(a:number[][]){
  for(let i=0;i<a.length;i++){
    const pivot=a[i]!,d=pivot[i]!
    if(Math.abs(d)<1e-14)throw Error('Singular fit')
    for(let j=i;j<pivot.length;j++)pivot[j]!/=d
    for(const [k,row] of a.entries())if(k!==i){
      const m=row[i]!
      for(let j=i;j<row.length;j++)row[j]!-=m*pivot[j]!
    }
  }
  return a.map(row=>row.at(-1)!)
}
export function fitBow(size=captain.hand){
  const targets=trailingStuds()
  const a=[-.972535,-.006853,.127069,21.3467,19.6177,221.8966,
    68.6933,56.5203,17.952,22.458,-2.272,41.838,104.196,52.983,-5.48,72.337,59.157,39.44]
  const b=[-1.0105,-.009961,.14185,21.2974,18.365,224.002,
    69.5524,55.9543,18.26498,22.043,-4.417,46.008,103.186,54.00,-3.267,70.343,62.538,40.57]
  const x=a.map((val,i)=>lerp(val,b[i]!, (size-.798)/.077))
  const units=x.map((_,i)=>i<3?.016:i<6?1.1:2)
  function error(p:number[]){
    const four=(i:number)=>p.slice(i,i+4) as Joint
    const s:HandSpec={side:'right',size,cup:.38,tension:.17,wrist:p.slice(0,3) as V,
      basis:axes(p[3]!,p[4]!,p[5]!),thumb:four(6),fingers:[four(10),four(14),[4,68,85,38],[10,71,80,39]]}
    const h=articulate('sena',s)
    return drivers.flatMap(k=>sub(gap(h,k).point,targets[k].center))
  }
  const dot=(u:number[],v:number[])=>u.reduce((t,s,k)=>t+s*v[k]!,0)
  for(let pass=0;pass<=20;pass++){
    const e=error(x)
    if(Math.hypot(...e)<5e-13)return {size,wrist:x.slice(0,3),angles:x.slice(3,6),
      thumb:x.slice(6,10),index:x.slice(10,14),middle:x.slice(14,18)}
    const h=.00001
    const cols=x.map((_,j)=>{
      const u=x.slice();u[j]!+=units[j]!*h
      return error(u).map((t,i)=>(t-e[i]!)/h)
    })
    const matrix=e.map((_,i)=>cols.map(c=>c[i]!))
    const w=solve(matrix.map((r,i)=>[...matrix.map((q,j)=>dot(r,q)+(i===j?1e-10:0)),-e[i]!]))
    for(const [j,c] of cols.entries())x[j]!+=units[j]!*dot(w,c)
  }
  throw Error('Change the neutral wrist or adjust the finger spread')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)console.log(JSON.stringify(fitBow(),null,2))
