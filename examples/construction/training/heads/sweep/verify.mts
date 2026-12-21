/** Recompute scores from the retained ordinate arrays. The proposal
 * is experimental. The validation choice is not an engine default. */
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const dir=process.argv[2]!
const read=(s:string)=>JSON.parse(readFileSync(join(dir,s+'.json'),'utf8'))
const data=read('results'),rules=read('rules')
assert.deepEqual(data.controls,rules.choices[Object.values(data.policy).join('/')])
assert.equal(data.nRules,200)
const pages=new Set<string>()
for(const part of ['train','validation','test']){
 for(const p of data[part].pages){assert(!pages.has(p));pages.add(p)}
 for(const label of ['seed','selected']){
   let total=0
   for(const r of data[part].rows){
     const a=r[label+'Shape'] as number[]
     assert.equal(a.length,7)
     const error=a.reduce((s,v,i)=>s+Math.abs(v-r.target[i]),0)/a.length
     assert(Math.abs(error-r[label])<1e-9)
     total+=error
   }
   assert(Math.abs(total/data[part].n-data[part].mean[label])<1e-9)
 }
}
console.log('Jaw contour error, fractions of chord',data.test.views)
