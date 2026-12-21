import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {fittedEarControls,checkHeadProfile,example} from '../../../../../src/construction'
const data=JSON.parse(readFileSync(join(process.argv[2]!,'results.json'),'utf8'))
assert.deepEqual(data.controls,fittedEarControls)
const plan=example('oru-head').plan
const head=plan.items[0]!
if(head.type!=='head')throw Error('Select the head.')
const a=checkHeadProfile(plan)
head.planes={...head.planes,...fittedEarControls}
const b=checkHeadProfile(plan)
assert.deepEqual(a.head,b.head)
for(const side of ['left','right'] as const){
 const orig=a.ears![side],fit=b.ears![side]
 for(const key of ['inner','outer'] as const)assert.deepEqual(orig.summary[key].expected,fit.summary[key].expected)
 for(const v of Object.values(fit.summary))assert(v.maximum<.002)
}
console.log('Fitted side view preserves the face and ear heights.')
console.log('Ear distances in ear heights',data.test.mean,'misses',data.test.losses)
