import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {jawCorner,simpleJaw,fittedJaw} from '../../../../../src/construction'
import type {P} from '../../../../../src/construction/space'
const data=JSON.parse(readFileSync(join(process.argv[2]!,'results.json'),'utf8'))
assert.deepEqual(data.controls,fittedJaw)
for(const part of ['train','validation','test']){
 for(const row of data[part].rows){
   for(const [name,rule] of [['seed',simpleJaw],['selected',fittedJaw]] as const){
      const length=(a:P,b:P)=>Math.hypot(a[0]-b[0],a[1]-b[1])
      const point=jawCorner(row.ear,row.chin,rule)
      assert(Math.abs(length(point,row.target)/length(row.ear,row.chin)-row[name])<1e-9)
      const turn=([a,b]:P):P=>[4-2*b,7+2*a]
      assert(length(jawCorner(turn(row.ear),turn(row.chin),rule),turn(point))<1e-8)
   }
 }
}
console.log('Profile corner error in ear to chin lengths',data.test.mean,'misses',data.test.losses)
