/** A second metric implementation. Walk the live figure construction,
 * compare the actual 2D pen stations and verify against the sealed run. */
import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {stage,type LifeInput} from '../../../src/construction/life/model.ts'
import {marks,marksSchema} from '../../../src/construction/life/overlay.ts'
import {links} from '../../../src/construction/life/cues.ts'
import spec from '../transfer.json'
import split from '../split.json'
const example=fileURLToPath(new URL('../',import.meta.url))
const root=resolve(process.argv[2]!),tag=process.argv[3]
if(tag!=='test'&&tag!=='transfer')throw Error('Specify the data folder and test or transfer.')
const set=tag==='test'?split.splits.test:spec
const locked=JSON.parse(read(resolve(example,'freeze.json'),'utf8'))
const digest=(path:string)=>createHash('sha256').update(read(path)).digest('hex')
for(const [file,hash] of Object.entries(locked.code)){
  if(hash!==digest(resolve(example,file)))throw Error('Calibration source changed. '+file)
}
const selected=resolve(example,'../../src/construction/life/selected.json')
if(locked.files['selected.json']!==digest(selected))throw Error('Rules have changed.')
const proof=tag==='test'?JSON.parse(read(resolve(example,'results.json'),'utf8')).rows:null
const avg=(n:number[])=>n.reduce((a,b)=>a+b,0)/n.length
const numeric=(n:number)=>{
  if(!Number.isFinite(n))throw Error('Non-finite result')
  return +n.toFixed(8)
}
const load=(file:string)=>JSON.parse(read(resolve(root,tag,file+'.json'),'utf8'))
const methods=['prior','basic','trained'] as const
const fields=['edge','joint','knee','elbow'] as const
const bodyRows=[]
let difference=0
for(const actor of set.bodies)for(const pose of set.poses){
  const id=actor+'--'+pose,source=load('inputs/'+id),truth=marksSchema.parse(load('truth/'+id))
  for(const [i,camera] of set.cameras.entries()){
    const job:LifeInput={actor:actor==='ama'?'ama':'oru',format:'life-drawing/v1',pose:source,azimuth:camera[0]!,elevation:camera[1]!}
    const values=Object.fromEntries(methods.map(method=>{
      const v=stage({...job,method})
      const samples=links.map(k=>marks(v,truth,i,k))
      const mean=(n:number[])=>numeric(avg(n)/7.4)
      const joints=samples.map(s=>s.joint)
      return [method==='trained'?'selected':method,{
        edge:mean(samples.flatMap(s=>s.compare.map(k=>k.distance))),
        joint:mean(joints),elbow:mean(joints.slice(0,2)),knee:mean(joints.slice(2))
      }]
    }))
    if(proof){
      const row=proof[bodyRows.length]
      if(row.pose!==pose||row.actor!==actor||String(row.camera)!==String(camera))throw Error('Wrong order.')
      for(const [k,metrics] of Object.entries(values))for(const field of fields){
        difference=Math.max(difference,Math.abs(row.values[k][field]-metrics[field]))
      }
      if(difference>2e-8)throw Error('Drawing and sealed evaluator disagree. '+difference)
    }
    bodyRows.push({actor,pose,camera,values})
  }
}
const rows=bodyRows.slice()
function summary(group:typeof rows){
  const values=(key:string)=>Object.fromEntries(fields.map(field=>[field,numeric(avg(group.map(row=>row.values[key]![field])))]))
  const wins=(k:string)=>group.filter(r=>r.values.selected!.edge+1e-8<r.values[k]!.edge).length
  return {count:group.length,better:wins('prior'),betterThanBasic:wins('basic'),prior:values('prior'),basic:values('basic'),selected:values('selected')}
}
function by(key:'actor'|'pose'|'camera'){
  return Object.fromEntries(Array.from(new Set(rows.map(r=>String(r[key])))).map(id=>[id,summary(rows.filter(r=>String(r[key])===id))]))
}
const result={summary:summary(rows),actors:by('actor'),poses:by('pose'),cameras:by('camera'),rows}
if(proof)console.log('Max error vs sealed test',difference)
if(process.argv[4])write(process.argv[4],JSON.stringify(result)+'\n',{flag:'wx'})
for(const [name,s] of Object.entries({all:result.summary,...result.actors})){
 console.log(name,s.count,s.better,s.betterThanBasic,...[s.prior,s.basic,s.selected].map(q=>[q.edge,q.joint,q.elbow,q.knee].map(n=>n!.toFixed(4)).join(' ')))
}
