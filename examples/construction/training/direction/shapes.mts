/** Join a fixed set of independent proofs with cheap, live pose measurements.
 * Never route the mask score back into the runtime ranking function. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {volumeWeights,poseRoughs,rankVolumes,volumeCandidates,actionPolicy,firstVolume,trainedAction} from '../../../../src/construction/action'
import {camera} from '../../../../src/construction/space'
import {poses} from './poses-depth'
const [split,root]=process.argv.slice(2) as ['train'|'validation'|'test',string]
if(!['train','validation','test'].includes(split)||!root)throw Error('Pass a split and run folder')
const path=(s:string)=>join(root,s+'.json')
const read=(s:string)=>JSON.parse(readFileSync(path(s),'utf-8'))
const write=(s:string,v:unknown)=>writeFileSync(path(s),JSON.stringify(v),{flag:'wx'})
if(existsSync(path('freeze'))!==(split==='test'))throw Error('Only process the test set after freezing')
if(split==='test')assert.deepEqual(read('freeze').policy,actionPolicy)
const proofs=read('proof-'+split)
type Proof={
 actor:unknown
 view:unknown
 request:unknown
 options:{id:string;features:number[]}[]
 first:string
 pilotRule:string
 selected?:string
}
const cases:Proof[]=[]
for(const p of poses(split)){
 const cam=camera(p.view),{roughs,request}=poseRoughs(p.actor,cam,p.request)
 const row:Proof=proofs[cases.length]
 assert.equal(JSON.stringify([row.actor,row.view,row.request]),JSON.stringify([p.actor,p.view,p.request]))
 const drawings=volumeCandidates(roughs,cam,request.intent,request.strength)
 assert.equal(drawings.length,row.options.length)
 for(const [i,d] of drawings.entries()){
    const o=row.options[i]!
    assert.equal(o.id,d.id)
    assert.deepEqual(o.features,d.features.slice(0,9).map(v=>v||0))
    o.features=d.features
    assert(d.features.every(Number.isFinite))
 }
 assert.equal(row.first,rankVolumes(drawings,firstVolume)[0]!.id)
 assert.equal(row.pilotRule,rankVolumes(drawings,{...firstVolume,...trainedAction})[0]!.id)
 if(split==='test')row.selected=rankVolumes(drawings,actionPolicy)[0]!.id
 cases.push(row)
}
if(split==='train'){
  const rules={kind:'pose',seed:firstVolume,pilotRule:{...firstVolume,...trainedAction},weights:volumeWeights}
  if(existsSync(path('rules')))assert.deepEqual(read('rules'),rules)
  else write('rules',rules)
}
write(split,cases)
console.log('Verified',cases.length,split,'poses and',cases.reduce((n,x)=>n+x.options.length,0),'drawings.')
