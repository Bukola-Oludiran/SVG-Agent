/** Reuse the existing methods/optimize.py adapter on the extended catalog.
 * Score the ranker. Exact IDs, page locators and diagnosis overrides are
 * deterministic entry points, tested separately from natural-language search.
 */
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {lessons} from '../../../../src/construction/lessons'
import {rankMethods} from '../../../../src/construction/retrieval'
import {trainedSearch as seed,type SearchPolicy} from '../../../../src/construction/search-policy'
import {mixedSearch} from '../../../../src/construction/mixed-search'
const [stage,dir]=process.argv.slice(2) as [string,string]
if(!dir||!['train','test'].includes(stage))throw Error('Use train|test <folder>')
const src=fileURLToPath(new URL('.',import.meta.url))
mkdirSync(dir,{recursive:true})
const sha=(f:string)=>createHash('sha256').update(readFileSync(f)).digest('hex')
const save=(s:string,v:unknown)=>writeFileSync(join(dir,s+'.json'),JSON.stringify(v)+'\n',{flag:'wx'})
const splits=['train','validation','reserved']
const files=['route.mts','../methods/optimize.py',...splits.flatMap(s=>[s+'.tsv','../methods/'+s+'.tsv']),
   ...['curriculum','ink-lessons','search-policy','retrieval','vocabulary'].map(n=>'../../../../src/construction/'+n+'.ts')]
const hashes=Object.fromEntries(files.map(f=>[f,sha(join(src,f))]))
// Include the family and item-type tags used by the index. The geometry of an exercise has no effect.
const catalog=await import('../../../../src/construction/library')
hashes.examples=createHash('sha256').update(JSON.stringify(Object.values(catalog.examples).map(x=>[x.family,x.plan.items.map(i=>i.type)]))).digest('hex')
const labels=new Set(lessons.map(l=>l.id)),seen=new Set<string>()
function prompts(name:string){
 return ['foundations','added'].flatMap(source=>readFileSync(join(src,source==='added'?'':'../methods',name+'.tsv'),'utf8').trim().split(/\r?\n/)
   .filter(s=>s&&!s.startsWith('#')).map((s,i)=>{
     const [id,q]=s.split('\t'),accepted=id!.split(',')
     assert(accepted.every(x=>labels.has(x))&&q)
     const key=q.toLowerCase().replace(/\W+/g,'')
     assert(!seen.has(key),q);seen.add(key)
     return {id:name+'-'+source+'-'+(i+1),q,accepted,source}
   }))
}
type Task=ReturnType<typeof prompts>[number]
const order=Object.keys(seed) as (keyof SearchPolicy)[]
const rules={
 terminology:{basic:'Use the core terms.',studio:'Combine common terms and technical equivalents.'},
 hints:{none:'Use only the methods and their subjects.',soft:'Lower the weight of everyday cues.',full:'Weigh everyday cues as much as a tag.'},
 focus:{names:'Read the name first.',tags:'Prioritize subject terms.',procedures:'Reward the procedure and checks.',repairs:'Give the check and correction nearly as much weight as the title.'},
 spans:{off:'Count single term matches.',pairs:'Reward adjacent pairs.',phrases:'Strongly favor adjacent pairs.'},
 coverage:{normal:'Reward the portion of the query covered.',strong:'Reward the count of matching terms.',equal:'Sum the term weights.'}
}
const match=(t:Task,p:SearchPolicy)=>rankMethods(t.q,5,p,true).map(m=>m.id)
const rank=(t:Task,ids:string[])=>1+ids.findIndex(x=>t.accepted.includes(x))
const train=prompts('train'),validation=prompts('validation')
if(stage==='train'){
 assert(!existsSync(join(dir,'freeze.json')))
 save('rules',{originalSearch:seed,rules,order,hashes})
 const make=(t:Task)=>({...t,ranks:{} as Record<string,number>})
 const a=train.map(make),b=validation.map(make)
 function walk(i:number,policy:SearchPolicy){
    const k=order[i]
    if(k){for(const v of Object.keys(rules[k]))walk(i+1,{...policy,[k]:v});return}
    const key=order.map(s=>policy[s]).join('/')
    for(const row of [...a,...b])row.ranks[key]=rank(row,match(row,policy))
 }
 walk(0,seed)
 save('train',a);save('validation',b)
 console.log('Examples',a.length,b.length,'policies',Object.keys(a[0]!.ranks).length)
}else{
 const lock=JSON.parse(readFileSync(join(dir,'freeze.json'),'utf8'))
 assert.deepEqual(lock.policy,mixedSearch);assert.deepEqual(lock.sources,hashes)
 for(const [f,d] of Object.entries(lock.files))assert.equal(sha(join(dir,f)),d)
 const metrics=(ts:Task[])=>{
    const rows=ts.map(t=>{
       const before=match(t,seed),after=match(t,mixedSearch)
       return {...t,before,after,a:rank(t,before),b:rank(t,after)}
    })
    const count=(k:'a'|'b',n:number)=>rows.filter(r=>r[k]>0&&r[k]<=n).length
    return {n:ts.length,top1:[count('a',1),count('b',1)],top3:[count('a',3),count('b',3)],top5:[count('a',5),count('b',5)],rows}
 }
 const test=prompts('reserved')
 const result={train:metrics(train),validation:metrics(validation),test:metrics(test),
    foundations:metrics(test.filter(t=>t.source==='foundations')),added:metrics(test.filter(t=>t.source==='added'))}
 save('results',{policy:mixedSearch,...result})
 for(const [s,{rows,...r}] of Object.entries(result))console.log(s,r)
}
