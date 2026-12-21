import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {measureMouth,landmarkOptions,divided,equilateral,type HeadLandmarks,type MouthPolicy} from '../../../../src/construction/mouth-locator'
import {mouthPolicy} from '../../../../src/construction/mouth-policy'
import {type P,distance2} from '../../../../src/construction/space'
const [step,root]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(step)||!root)throw Error('Use train|test <new output folder>')
const src=fileURLToPath(new URL('.',import.meta.url))
const path=(n:string)=>join(root,n+'.json')
const save=(n:string,data:unknown)=>writeFileSync(path(n),JSON.stringify(data)+'\n',{flag:'wx'})
mkdirSync(root,{recursive:true})
assert.equal(existsSync(path('freeze')),step==='test')
const choices:MouthPolicy[]=[]
const keys=<T extends object>(x:T)=>Object.keys(x) as (keyof T)[]
for(const down of keys(landmarkOptions.down))for(const across of keys(landmarkOptions.across))
 for(const triangle of keys(landmarkOptions.triangle))choices.push({down,across,triangle})
const label=(p:MouthPolicy)=>[p.down,p.across,p.triangle].join('/')
const language={
 down:{third:'Come down one third of the distance from the nose base to the chin.',short:'Use 28.5% of the nose to chin drop.',
 medium:'Use 38.5% of the nose to chin drop.',deep:'Use 43% of the nose to chin drop.',half:'Split the lower face in half.'},
 across:{third:'Use the first third of the sideways offset from the nose to the chin.',near:'Take only 18.5% of the sideways offset toward the chin.',
 half:'Travel halfway across the sideways offset from the nose to the chin.',far:'Travel 69% of the sideways offset.',chin:'Align to the chin across the face.'},
 triangle:{none:'Leave the equilateral construction as a comparison.',little:'Shift the mark 8% toward the outer eye triangle point.',quarter:'Shift a quarter of the way toward the eye triangle point.',half:'Average with the eye triangle point.',full:'Use the equilateral eye triangle alone.'},
}
if(step==='train')save('rules',{kind:'head',weights:landmarkOptions,seed:divided,language,triangle:equilateral})
else assert.deepEqual(JSON.parse(readFileSync(path('freeze'),'utf8')).policy,mouthPolicy)
for(const split of step==='train'?['train','validation']:['test']){
 const rows=readFileSync(join(src,split+'.tsv'),'utf8').trim().split('\n').filter(x=>x&&!x.startsWith('#')).map(line=>{
    const [id,...values]=line.trim().split(/\s+/)
    const n=values.map(Number)
    assert.equal(n.length,17)
    assert(n.every(Number.isFinite))
    const pt=(k:number):P=>[n[k]!,n[k+1]!]
    const input:HeadLandmarks={eyes:[pt(5),pt(7)],nose:pt(9),chin:pt(11)}
    const a=pt(13),b=pt(15)
    const target:P=[(a[0]+b[0])/2,(a[1]+b[1])/2]
    const options=Object.fromEntries(choices.map(rule=>{
       const q=measureMouth(input,rule)
       const error=distance2(q.center,target)/q.unit
       return [label(rule),{soft:1-error,hard:error<=.1,error,center:q.center}]
    }))
    return {id,page:n[0],scale:n.slice(1,5),input,target,width:distance2(a,b),options}
 })
 assert.equal(new Set(rows.map(r=>r.id)).size,rows.length)
 save(split,rows)
 console.log(split,rows.length,choices.length,createHash('sha256').update(readFileSync(path(split))).digest('hex'))
}
