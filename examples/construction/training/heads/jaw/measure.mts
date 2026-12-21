/** Use two landmarks to locate a third. No renders or character controls
 * enter this experiment. Normalize only for scale, translation and tilt. */
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {jawCorner,simpleJaw,type JawRule} from '../../../../../src/construction/jaw-rule'
import type {P} from '../../../../../src/construction/space'
const [mode,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(mode)||!out)throw Error('Use train|test and a new output directory')
const src=dirname(fileURLToPath(import.meta.url))
mkdirSync(out,{recursive:true})
const filepath=(s:string)=>join(out,s+'.json')
const emit=(id:string,value:unknown)=>writeFileSync(filepath(id),JSON.stringify(value)+'\n',{flag:'wx'})
assert.equal(existsSync(filepath('freeze')),mode==='test')
const opts={
  run:{back:.29,third:simpleJaw.along,short:.36,mid:.39,long:.42,deep:.45,half:.50,late:.53,far:.56},
  turn:{flat:.09,low:.12,soft:.15,shallow:.17,base:simpleJaw.below,firm:.23,high:.26,strong:.29,square:.32}
}
const seed={run:'third',turn:'base'}
type Rule=typeof seed
const key=(r:Rule)=>r.run+'/'+r.turn
const language=Object.fromEntries((Object.keys(opts) as (keyof Rule)[]).map(k=>[k,
   Object.fromEntries(Object.entries(opts[k]).map(([s,v])=>[s,k==='run'?
    'Start at '+(100*v).toFixed(1)+' percent of the ear to chin line.':
    'Move toward the throat at right angles by '+Math.round(100*v)+' percent of that length.']))]))
const choices:Record<string,JawRule>={}
const add=(r:Rule)=>{
   choices[key(r)]={along:(opts.run as Record<string,number>)[r.run]!,below:(opts.turn as Record<string,number>)[r.turn]!}
}
if(mode==='train'){
 for(const run of Object.keys(opts.run))for(const turn of Object.keys(opts.turn))add({run,turn})
 emit('rules',{kind:'mandible',seed,weights:opts,language,choices})
}else{
 add(seed)
 add(JSON.parse(readFileSync(filepath('freeze'),'utf8')).policy as Rule)
}
for(const name of mode==='train'?['train','validation']:['test']){
 const lines=readFileSync(join(src,name+'.tsv'),'utf8').trim().split('\n').filter(s=>s&&!s.startsWith('#'))
 const rows=lines.map(s=>{
    const [id,page,...fields]=s.split(/\s+/)
    assert.equal(fields.length,6)
    const a=fields.map(Number)
    assert(a.every(Number.isFinite))
    const ear=a.slice(0,2) as P,target=a.slice(2,4) as P,chin=a.slice(4,6) as P
    const length=Math.hypot(chin[0]-ear[0],chin[1]-ear[1])
    const options=Object.fromEntries(Object.entries(choices).map(([k,rule])=>{
       const sample=jawCorner(ear,chin,rule)
       const error=Math.hypot(sample[0]-target[0],sample[1]-target[1])/length
       return [k,{error,soft:1-error,hard:error<.05,sample}]
    }))
    return {id,page,target,ear,chin,options}
 })
 emit(name,rows)
 console.log(name,rows.length,'profiles,',Object.keys(choices).length,'rules')
}
