/** Study normalized shoulder contours on separate reference pages.
 * The user-supplied art provides all targets. The Oru rig supplies none. */
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {shoulderOptions as opts,firstShoulder as seed,shoulderRun,type ShoulderRule as Rule} from '../../../../../src/construction/shoulder-rule'
const [mode,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(mode)||!out)throw Error('Use train|test and a new output directory')
const src=dirname(fileURLToPath(import.meta.url))
mkdirSync(out,{recursive:true})
const file=(s:string)=>join(out,s+'.json')
const save=(s:string,x:unknown)=>writeFileSync(file(s),JSON.stringify(x)+'\n',{flag:'wx'})
assert.equal(existsSync(file('freeze')),mode==='test')
const key=(q:Rule)=>[q.start,q.spread,q.end].join('/')
const language=Object.fromEntries((Object.keys(opts) as (keyof Rule)[]).map(k=>[k,
  Object.fromEntries(Object.entries(opts[k]).map(([s,v])=>[s,k==='start'?
    'Place the first neck tangent at '+v+' of the outward span.':k==='spread'?
    'Put the second tangent at '+v+' of the span.':
    'Drop the second control point by '+v+' of the vertical distance to the shoulder.']))]))
const choices:Record<string,Rule>={}
const add=(r:Rule)=>choices[key(r)]=r
const fractions=[.125,.25,.375,.5,.625,.75,.875]
if(mode==='train'){
 for(const start of Object.keys(opts.start))for(const spread of Object.keys(opts.spread))for(const end of Object.keys(opts.end))add({start,spread,end} as Rule)
 save('rules',{kind:'shoulder',seed,weights:opts,language,choices,fractions})
}else{
 add(seed)
 add(JSON.parse(readFileSync(file('freeze'),'utf8')).policy as Rule)
}
function measure(p:number[]){
 const x0=p[0]!,y0=p[1]!,w=p.at(-2)!-x0,h=p.at(-1)!-y0
 assert(Math.abs(w)>25&&h>30)
 const shape=fractions.map(t=>{
    const y=y0+t*h
    for(let i=2;i<p.length;i+=2){
      const ax=p[i-2]!,ay=p[i-1]!,bx=p[i]!,by=p[i+1]!
      assert(ay<by)
      if(y>by)continue
      return (ax+(bx-ax)*(y-ay)/(by-ay)-x0)/w
    }
    throw Error('No intersection on this contour')
 })
 return shape
}
for(const name of mode==='train'?['train','validation']:['test']){
 const lines=readFileSync(join(src,name+'.tsv'),'utf8').trim().split('\n').filter(s=>s&&!s.startsWith('#'))
 const rows=lines.map(s=>{
    const [id,page,view,...fields]=s.split(/\s+/)
    const xy=fields.slice(4).map(Number)
    assert(xy.length%2===0&&xy.length>=10&&xy.every(Number.isFinite))
    const target=measure(xy)
    const options=Object.fromEntries(Object.entries(choices).map(([k,r])=>{
       const sample=fractions.map(t=>shoulderRun(t,r))
       const error=target.reduce((sum,v,i)=>sum+Math.abs(v-sample[i]!),0)/target.length
       return [k,{error,soft:1-error,hard:error<=.05,sample}]
    }))
    return {id,page,target,view,options}
 })
 save(name,rows)
 console.log(name,rows.length,'shoulder contours ×',Object.keys(choices).length,'rules')
}
