import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {fittedMouth} from '../../../../../src/construction/mouth-performance'
const data=JSON.parse(readFileSync(join(process.argv[2]!,'results.json'),'utf8'))
assert.deepEqual(fittedMouth,data.policy)
for(const split of ['test','extra']){
  const {mean,originalByField,selectedByField}=data[split]
  assert(mean.seed>mean.selected)
  for(const i of [0,1,2,3,4,5]){
    assert(Math.abs(selectedByField[i]-originalByField[i])<1e-9)
  }
  const change=data[split].chinChange as number[]
  assert(change.length===2&&change.every(x=>Number.isFinite(x)&&x>=0&&x<.16))
  console.log(split,'mean change to projected chin in eye spans',change)
  console.log(split,'mouth reduction (%)',100*(1-mean.selected/mean.seed))
}
