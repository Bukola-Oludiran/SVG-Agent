/** Bring the target wrist into the source chest frame. Only then look
 * at the target socket. These transitions reuse actions and are correlated. */
import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {type LifeCues,sides,safe,type LifeSide} from '../../../src/construction/life/cues.ts'
import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
import {type V,perpendicular,sub,cross,add,dot,dist} from '../../../src/construction/space.ts'
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'))
const folder=process.argv[2]!,dest=process.argv[3]!
function basis(pose:LifeCues,side:LifeSide){
 const p=pose.points,a=p[side+'Collar']!,y=safe(sub(p.neck!,p.chest!))
 const x=perpendicular(y,sub(p.leftCollar!,p.rightCollar!)),z=cross(x,y)
 function local(point:V):V{
   const t=sub(point,a)
   return [dot(t,x),dot(t,y),dot(t,z)]
 }
 function apply([i,j,k]:V){return add(add(add(a,x,i),y,j),z,k)}
 return {local,apply}
}
function check(rows:Record<string,LifeCues>){
 const list=Object.keys(rows).sort()
 const data:number[][]=[]
 let pivot=0
 for(const key of list)for(const side of sides){
    const source=rows[key]!
    const {apply}=basis(source,side),p=shoulderPivot(source,side)
    const near=dist(p.collar,p.blade),far=dist(p.blade,p.joint)
    for(const dst of list){
     if(key===dst||key.split('--')[0]!==dst.split('--')[0])continue
     const to=rows[dst]!,{local}=basis(to,side)
     const wrist=apply(local(to.points[side+'Wrist']!))
     const hit=p.at(wrist)
     pivot=Math.max(pivot,Math.abs(near-dist(p.collar,hit.blade)),Math.abs(far-dist(hit.blade,hit.joint)))
     const expected=apply(local(to.points[side+'Shoulder']!))
     data.push([dist(p.joint,expected),dist(hit.joint,expected)].map(t=>100*t/7.4))
    }
 }
 function scores(col:number){
    const s=data.map(p=>p[col]!).sort((a,b)=>a-b)
    return {mean:s.reduce((u,v)=>u+v,0)/s.length,median:s[s.length/2],p90:s[Math.floor(s.length*.9)]}
 }
 return {pairs:data.length,fixed:scores(0),follow:scores(1),improved:data.filter(r=>r[0]!>r[1]!).length,maxLinkChange:pivot}
}
const test=read(fileURLToPath(new URL('../inputs.json',import.meta.url)))
const validation=Object.fromEntries(readdirSync(folder).filter(f=>f.endsWith('.json')).map(f=>[f,read(join(folder,f))]))
const result={measure:'Socket distance as percentage of standing height. Maximum link change in rig units.',validation:check(validation),catalog:check(test)}
writeFileSync(dest,JSON.stringify(result,null,2)+'\n')
console.log(result)
