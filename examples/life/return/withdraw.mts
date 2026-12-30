/** Rebuild the departing hand at 32 positions per frame. A small
 * positive gap on two successive drawings can hide an intervening cut. */
import {act} from './score.mts'
import {gap} from '../../../src/construction/handoff/grip.ts'
import {clockKey} from '../../../src/construction/handoff/key.ts'
import {clash,collider} from '../../../src/construction/handoff/collisions.ts'
import {finishHand} from '../../../src/construction/handoff/details.ts'
const delays=process.argv.includes('--all')?[0,1,2,3,4,5,6]:[0,6]
for(const carrier of ['ama','oru'] as const)for(const delay of delays){
  const edits={carrier,delay},release=52+delay
  const failures=[]
  let smallest=Infinity,samples=0
  const metal=clockKey(carrier==='ama'?'oru':'ama').surfaces.map(collider)
  for(let i=-8;i<=128;i++){
    const t=release+i/32,f=act(t,edits),hand=f.other.actor.grip.left.hand
    const palm=gap(hand,'palm')
    if(i>0)smallest=Math.min(smallest,palm.clearance)
    const hits=clash(finishHand(hand).surfaces,metal)
    if(hits.length||i>0&&palm.clearance<0)failures.push({t,hits,palm:palm.clearance})
    samples++
  }
  console.log(JSON.stringify({carrier,delay,release,smallest,failures,samples}))
  if(failures.length)process.exitCode=1
}
