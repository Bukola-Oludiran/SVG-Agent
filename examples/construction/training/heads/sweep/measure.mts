/** Study the shape after chord length, position, and paper roll have
 * been removed. Angles are estimates. No Oru landmark sets a target. */
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {faceStyle,headSurface} from '../../../../../src/construction/head'
import {camera,type P,lerp} from '../../../../../src/construction/space'
import {jawOutline} from '../../../../../src/construction/jaw-outline'
const [mode,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(mode)||!out)throw Error('Use train|test and a new output directory')
const src=dirname(fileURLToPath(import.meta.url))
mkdirSync(out,{recursive:true})
const file=(s:string)=>join(out,s+'.json')
const save=(s:string,x:unknown)=>writeFileSync(file(s),JSON.stringify(x)+'\n',{flag:'wx'})
assert.equal(existsSync(file('freeze')),mode==='test')
const opts={
   sweep:{cut:-.72,light:-.36,straight:0,short:.25,soft:.5,rounded:.75,full:1,deep:1.25},
   breadth:{slight:.9,narrow:.95,regular:1,broad:1.05,square:1.1},
   height:{below:-.022,low:-.011,center:0,raised:.011,high:.022}
}
const seed={sweep:'straight',breadth:'regular',height:'center'}
type Rule=typeof seed
const key=(q:Rule)=>[q.sweep,q.breadth,q.height].join('/')
const language=Object.fromEntries((Object.keys(opts) as (keyof Rule)[]).map(k=>[k,
  Object.fromEntries(Object.entries(opts[k]).map(([s,v])=>[s,k==='sweep'?
    'Round the run under the jaw by a factor of '+v+'.':k==='breadth'?
    'Scale the width around the jaw corner by '+v+'.':
    'Move the corner up by '+(100*v).toFixed(1)+' percent of a head.']))]))
const choices:Record<string,{jawSweep:number,jawTurn:number,jawAngleHeight:number}>={}
const add=(r:Rule)=>{
   const table:Record<keyof Rule,Record<string,number>>=opts
   choices[key(r)]={jawSweep:table.sweep[r.sweep]!,jawTurn:table.breadth[r.breadth]!,jawAngleHeight:table.height[r.height]!}
}
const fractions=[.14,.28,.42,.56,.70,.84,.94]
if(mode==='train'){
 for(const sweep of Object.keys(opts.sweep))for(const breadth of Object.keys(opts.breadth))for(const height of Object.keys(opts.height))add({sweep,breadth,height})
 save('rules',{kind:'sweep',seed,weights:opts,language,choices,fractions})
}else{
 add(seed)
 add(JSON.parse(readFileSync(file('freeze'),'utf8')).policy as Rule)
}
function values(points:P[],direction:number){
 const [x,y]=points[0]!,last=points.at(-1)!
 const u=last[0]-x,v=last[1]-y,k=u*u+v*v
 assert(k>1e-8)
 const qs=points.map(([a,b])=>[((a-x)*u+(b-y)*v)/k,direction*((b-y)*u-(a-x)*v)/k] as P)
 return fractions.map(t=>{
    let value=-Infinity
    for(let i=1;i<qs.length;i++){
       const [a,b]=qs[i-1]!,[c,d]=qs[i]!
       if(a>t||t>c||a===c)continue
       value=Math.max(value,lerp(b,d,(t-a)/(c-a)))
    }
    assert(Number.isFinite(value))
    return value
 })
}
const cache=new Map<string,number[]>()
function predict(k:string,yaw:number,pitch:number){
   const id=[k,yaw,pitch].join(':')
   const hit=cache.get(id)
   if(hit)return hit
   // A neutral volume study shares every control across the cameras.
   const h=faceStyle.parse({planes:{...choices[k]},mouth:0,purse:0,smile:0})
   const f=headSurface(h).planes!,cam=camera({projection:'orthographic',azimuth:-yaw,elevation:pitch,span:2})
   const pts=jawOutline(f,cam.plot,-1,68).map(q=>{const [x,y]=cam.plot(q);return [x,-y] as P})
   const vals=values(pts,1)
   cache.set(id,vals)
   return vals
}
for(const name of mode==='train'?['train','validation']:['test']){
 const lines=readFileSync(join(src,name+'.tsv'),'utf8').trim().split('\n').filter(s=>s&&!s.startsWith('#'))
 const rows=lines.map(s=>{
    const [id,page,...fields]=s.split(/\s+/)
    const [yaw,pitch,dir,...xy]=fields.map(Number) as [number,number,number,...number[]]
    assert(xy.length%2===0&&xy.length>=10&&xy.every(Number.isFinite))
    const target=values(Array.from({length:xy.length/2},(_,i)=>[xy[2*i]!,xy[2*i+1]!] as P),dir)
    const options=Object.fromEntries(Object.keys(choices).map(k=>{
       const sample=predict(k,yaw,pitch)
       const error=target.reduce((sum,v,i)=>sum+Math.abs(v-sample[i]!),0)/target.length
       return [k,{error,soft:1-error,hard:error<=.03,sample}]
    }))
    return {id,page,target,yaw,pitch,options}
 })
 save(name,rows)
 console.log(name,rows.length,'outlines,',Object.keys(choices).length,'rules')
}
