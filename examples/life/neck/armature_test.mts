/** Paired solver check. Only the second path has intermediate rig controls.
 * The live engine gets no reference surface positions in either path. */
import {closeSync,openSync,writeSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {inputs} from './poses.mts'
import {stage} from '../../../src/construction/life/model.ts'
import {lifeCues} from '../../../src/construction/life/cues.ts'
import {neckSurface} from '../../../src/construction/life/neck.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import {deepStrictEqual} from 'node:assert'

const [folder,out]=process.argv.slice(2)
const fd=openSync(out!+'.f32','wx')
const keys:string[]=[]
let drift=0
for(const [key,pose] of inputs('','held')){
  const [actor,name]=key.split('--')
  const card=lifeCues.parse(JSON.parse(readFileSync(join(folder!,actor!,name+'.json'),'utf8')))
  const {neckLinks,...bare}=card
  if(!neckLinks)throw Error('Missing rig controls in '+key)
  deepStrictEqual(bare,pose)
  const [s,m]=[pose,card].map(p=>neckSurface(stage({format:'life-drawing/v1',actor:'oru',pose:p})))
  if(!s||!m||s.authored||!m.authored||s.rest!==m.rest)throw Error('Unexpected inputs in '+key)
  const next=editLifePose(card,[{part:'neck',turn:[20,10,-6]}])
  const turned=neckSurface(stage({format:'life-drawing/v1',actor:'oru',pose:next}))
  drift=Math.max(drift,...turned.lengths.map((v,i)=>Math.abs(v-m.lengths[i]!)))
  const values=new Float32Array([s.xyz,m.xyz,s.chain.slice(1,3),m.chain.slice(1,3)].flat(2))
  if(!values.every(Number.isFinite))throw Error('Non-finite output in '+key)
  if(writeSync(fd,values)!==values.byteLength)throw Error('Incomplete prediction')
  keys.push(key)
}
closeSync(fd)
if(drift>1e-9||keys.length!==256)throw Error('Test data mismatch')
writeFileSync(out!+'.json',JSON.stringify({keys,drift}))
console.log(keys.length,'paired cards. Largest length change after edit',drift)
