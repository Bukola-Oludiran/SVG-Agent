/** Drawing side of the blind check. No reference surface, pose matrices
 * or reference elbows are inputs to this script. Consumer reads float32 triples. */
import {closeSync,openSync,readdirSync,readFileSync,writeFileSync,writeSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import {stage} from '../../../src/construction/life/model.ts'
import {lifeSurface,deform} from '../../../src/construction/life/surface.ts'
import {drivers} from '../../../src/construction/life/bind.ts'
const here=dirname(fileURLToPath(import.meta.url))
const [source,tag,dest]=process.argv.slice(2)
const read=(p:string)=>JSON.parse(readFileSync(p,'utf-8'))
const dir=join(source!,tag!,'inputs')
const rows=tag==='held'?read(join(here,'../inputs.json')):Object.fromEntries(
  readdirSync(dir).filter(k=>k.endsWith('.json')).map(k=>[k.slice(0,-5),read(join(dir,k))]))
const file=openSync(dest!+'.f32','w'),log=[]
for(const key of Object.keys(rows).sort()){
  const v=stage({format:'life-drawing/v1',actor:key.startsWith('ama--')?'ama':'oru',pose:rows[key]})
  const {xyz,rest,motion}=lifeSurface(v)
  const rigid=deform(rest.xyz,motion,true)
  const fixed=motion.map((m,i)=>/^(clavicle|shoulder)/.test(drivers[i]!)?motion[drivers.indexOf('spine01')]!:m)
  const locked=deform(rest.xyz,fixed)
  const data=new Float32Array([rest.xyz,rigid,locked,xyz].flat(2))
  if(!data.every(Number.isFinite))throw Error('invalid surface')
  writeSync(file,data)
  log.push({key,limited:rest.limited,elbows:[v.limbs.leftArm.b,v.limbs.rightArm.b]})
}
closeSync(file)
writeFileSync(dest!+'.json',JSON.stringify(log))
console.log('Predicted',log.length,'limited',log.filter(k=>k.limited).length)
