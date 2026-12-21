/** Check the learned controls and recompute all scores on new pages. */
import {fittedShoulder} from '../../../../../src/construction/shoulder-performance'
import {shoulderRun,firstShoulder} from '../../../../../src/construction/shoulder-rule'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]!
const read=(s:string)=>JSON.parse(readFileSync(join(dir,s+'.json'),'utf8'))
const data=read('results'),rules=read('rules')
assert.deepEqual(data.controls,rules.choices[Object.values(data.policy).join('/')])
assert.equal(data.nRules,252)
assert.deepEqual(data.controls,fittedShoulder)
const pages=new Set<string>()
for(const part of ['train','validation','test']){
 for(const p of data[part].pages){assert(!pages.has(p));pages.add(p)}
 for(const label of ['seed','selected']){
   let total=0
   for(const r of data[part].rows){
     const a=r[label+'Shape'] as number[]
     assert.equal(a.length,7)
     for(const [i,v] of a.entries()){
       const predicted=shoulderRun(rules.fractions[i],label==='seed'?firstShoulder:fittedShoulder)
       assert(Math.abs(predicted-v)<1e-8)
     }
     const error=a.reduce((s,v,i)=>s+Math.abs(v-r.target[i]),0)/a.length
     assert(Math.abs(error-r[label])<1e-9)
     total+=error
   }
   assert(Math.abs(total/data[part].n-data[part].mean[label])<1e-9)
 }
}
console.log('Shoulder contour error, fractions of horizontal span',data.test.views)

