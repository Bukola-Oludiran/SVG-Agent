/** Match the live shape decoder and actual sparse inputs at calibration time. */
import {writeFileSync} from 'node:fs'
import {neckBind} from '../../../src/construction/life/neck-bind.ts'
import {inputs} from './poses.mts'
const [root,folder]=process.argv.slice(2)
for(const split of ['train','validation']){
  const cases=inputs(root!,split).map(([key,pose])=>({key,r:neckBind(pose).points,p:pose.points}))
  writeFileSync(folder+'/'+split+'-inputs.json',JSON.stringify(cases))
  console.log(split,cases.length)
}
