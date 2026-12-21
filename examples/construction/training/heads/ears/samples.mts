/** Measure the side rails in a frame of fixed ear height. The bowl and
 * the head are deliberately excluded. The fit cannot move the attachment. */
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs'
import {join,dirname} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {earModel} from '../../../../../src/construction/auricle'
import {faceStyle,headSurface} from '../../../../../src/construction/head'
const [mode,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(mode)||!out)throw Error('Use train|test and a new output directory')
const src=dirname(fileURLToPath(import.meta.url))
mkdirSync(out,{recursive:true})
const filepath=(s:string)=>join(out,s+'.json')
const emit=(id:string,value:unknown)=>writeFileSync(filepath(id),JSON.stringify(value)+'\n',{flag:'wx'})
assert.equal(existsSync(filepath('freeze')),mode==='test')
const opts={
  width:{slender:.82,light:.92,base:1,wide:1.1,broad:1.2},
  tilt:{forward:-6,base:0,slight:4,back:8,raked:12},
  rim:{narrow:.8,light:.9,base:1,wide:1.1,round:1.2},
  lobe:{narrow:.8,base:1,soft:1.12,round:1.24,broad:1.36},
}
const seed={width:'base',tilt:'base',rim:'base',lobe:'base'}
type Rule=typeof seed
const key=(rule:Rule)=>Object.values(rule).join('/')
const space=(group:keyof Rule)=>Object.keys(opts[group])
const language=Object.fromEntries((Object.keys(opts) as (keyof Rule)[]).map(k=>[k,
   Object.fromEntries(Object.entries(opts[k]).map(([s,v])=>[s,k==='tilt'?
     'Adjust the angle behind the jaw by '+v+' degrees.':
     'Set '+({width:'overall width',rim:'upper width',lobe:'lower width'}[k])+' to '+v+' times the starting width.']))]))
const ear=faceStyle.parse({planes:{}})
const skull=headSurface(ear).planes!
const options:Record<string,{earWidth:number,earTilt:number,rimWidth:number,lobeWidth:number}>={}
function sample(rule:Rule) {
  const pick=(k:keyof Rule)=>(opts[k] as Record<string,number>)[rule[k]]!
  const p=options[key(rule)]={earWidth:pick('width'),earTilt:pick('tilt'),rimWidth:pick('rim'),lobeWidth:pick('lobe')}
  const e=earModel(skull,{...ear.planes!,...p},-1)
  const rows=[.75,.5,.25].flatMap(v=>{const q=e.section(v);return [q.back,q.front]})
  return normalize(rows,e.height)
}
function normalize(row:number[],h:number){
  const center=(row[2]!+row[3]!)/2
  return row.map(v=>(v-center)/h)
}
const variants:Record<string,number[]>={}
if(mode==='train'){
 for(const width of space('width'))for(const tilt of space('tilt'))for(const rim of space('rim'))for(const lobe of space('lobe')){
   const rule={width,tilt,rim,lobe}
   variants[key(rule)]=sample(rule)
 }
 emit('rules',{kind:'ear',seed,weights:opts,language,choices:options})
}else{
 const selected=JSON.parse(readFileSync(filepath('freeze'),'utf8')).policy as Rule
 for(const rule of [seed,selected])variants[key(rule)]=sample(rule)
}
for(const name of mode==='train'?['train','validation']:['test']){
 const lines=readFileSync(join(src,name+'.tsv'),'utf8').trim().split('\n').filter(s=>s&&!s.startsWith('#'))
 const rows=lines.map(s=>{
    const [id,page,...fields]=s.split(/\s+/)
    assert.equal(fields.length,9)
    const raw=fields.slice(3).map(Number)
    assert(raw.every(Number.isFinite))
    for(const k of [0,2,4])assert(raw[k]!<raw[k+1]!)
    const target=normalize(raw,200)
    const options=Object.fromEntries(Object.entries(variants).map(([id,sample])=>{
       const errors=sample.map((v,i)=>Math.abs(v-target[i]!))
       const error=errors.reduce((a,b)=>a+b,0)/errors.length
       return [id,{error,soft:1-error,hard:Math.max(...errors)<.05,sample}]
    }))
    return {id,page,target,options}
 })
 emit(name,rows)
 console.log(name,rows.length,'outlines,',Object.keys(variants).length,'rules')
}
