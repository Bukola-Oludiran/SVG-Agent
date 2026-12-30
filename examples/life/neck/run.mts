/** Write only predictions. evaluate.py opens reference meshes afterwards. */
import {closeSync,openSync,writeFileSync,writeSync} from 'node:fs'
import {stage} from '../../../src/construction/life/model.ts'
import {lifeSurface} from '../../../src/construction/life/surface.ts'
import {neckSurface} from '../../../src/construction/life/neck.ts'
import {inputs} from './poses.mts'
import {mix} from '../../../src/construction/space.ts'
const [root,split,out]=process.argv.slice(2)
const fd=openSync(out!+'.f32','w')
const log=[]
for(const [key,pose] of inputs(root!,split!)){
  if(pose.neckLinks)throw Error('Unexpected link controls in a blind test')
  const v=stage({format:'life-drawing/v1',actor:'oru',pose,neck:'classic'})
  const prev=lifeSurface(v)
  const n=neckSurface(v)
  const [a,b,c]=n.bindLengths
  const straight=[a!,a!+b!].map(s=>mix(n.chain[0]!,n.chain[3]!,s/(a!+b!+c!)))
  const numbers=new Float32Array([prev.xyz,n.rest.xyz,n.legacy(),n.xyz,straight,n.chain.slice(1,3)].flat(2))
  if(!numbers.every(Number.isFinite))throw Error('Non-finite prediction')
  writeSync(fd,numbers)
  log.push({key,limited:n.rest.limited,lengths:n.lengths,bindLengths:n.bindLengths})
}
closeSync(fd)
writeFileSync(out!+'.json',JSON.stringify(log))
console.log('predicted',split,log.length,'limited',log.filter(t=>t.limited).length)
