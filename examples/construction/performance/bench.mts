/** Each stage has a fresh split and its own checked, text-editable policy.
 * Prepare the test observations only after SkillOpt has frozen a winner. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
export type Split='train'|'validation'|'test'
export type Choice=Record<string,string>
export type Option={soft:number;hard:number;features?:number[];id?:string;[k:string]:unknown}
export type Row={id:string;family:string;hash:string;options:Record<string,Option>|Option[]}
export type Vocabulary<C extends Choice>={ [K in keyof C]:Record<C[K],string>}
export type Rules<C extends Choice>={kind:string;heading:string;metric:string;seed:C;language:Vocabulary<C>;code:string[];trials?:number;weights?:unknown}
export const md=(q:unknown)=>createHash('sha256').update(JSON.stringify(q)).digest('hex')
export const avg=(q:number[])=>q.reduce((u,v)=>u+v,0)/q.length
export const fix=(q:number)=>Number(q.toFixed(8))
export const pairs=<C extends Choice,>(q:C,n:Vocabulary<C>)=>{
  let list=[q]
  for(const k of Object.keys(q))list=list.flatMap(c=>Object.keys(n[k]!).map(v=>({...c,[k]:v})))
  return list
}
export function bench<C extends Choice>(rules:Rules<C>){
 const [task,folder]=process.argv.slice(2)
 if(!folder||!['train','test','probe'].includes(task!))throw Error('Use train|test|probe FOLDER')
 const root=resolve(folder)
 mkdirSync(root,{recursive:true})
 const has=(name:string)=>existsSync(join(root,name+'.json'))
 const read=(name:string)=>JSON.parse(readFileSync(join(root,name+'.json'),'utf8'))
 const put=(name:string,v:unknown)=>{
    if(!JSON.stringify(v,(_k,n)=>{
       if(typeof n==='number'&&!Number.isFinite(n))throw Error('Non-finite measurement in '+name)
       return n
    }))throw Error('No data')
    writeFileSync(join(root,name+'.json'),JSON.stringify(v,null,name==='rules'?2:0)+'\n',{flag:'wx'})
 }
 if(task==='train'){
    if(has('freeze')||has('test'))throw Error('Use a fresh training folder')
    put('rules',rules)
 }
 if(task==='test'&&(!has('freeze')||md(read('rules'))!==md(rules)))throw Error('Freeze these rules before the test')
 const key=(p:C)=>Object.keys(rules.seed).map(k=>p[k]!).join('/')
 const selected:C=task==='test'?read('freeze').policy:rules.seed
 const configs=task==='test'?[rules.seed,selected]:pairs(rules.seed,rules.language)
 const measure=(fn:(p:C)=>Option)=>Object.fromEntries(configs.map(cfg=>[key(cfg),fn(cfg)]))
 const record=(split:Split,rows:Row[])=>{
   if(!rows.length||new Set(rows.map(r=>r.id)).size!==rows.length)throw Error('Empty or duplicate cases')
   const scores=rows.flatMap(r=>Object.values(r.options))
   if(!scores.every(r=>r.soft>=0&&r.soft<=1&&[0,1].includes(r.hard)))throw Error('Invalid benchmark objectives')
   if(task!=='probe')put(split,rows)
   console.log(split,rows.length,'cases',scores.length,'measurements')
 }
 const splits:Split[]=task==='test'?['test']:task==='probe'?['train']:['train','validation']
 return {task,root,selected,splits,configs,key,record,measure}
}
