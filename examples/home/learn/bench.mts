import fs from 'node:fs'
import path from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {type Lesson,exercise,options,choice} from './exercises.mts'
const base=path.dirname(fileURLToPath(import.meta.url)),[folder,num,action,reference]=process.argv.slice(2)
const n=Number(num),tag=String(n).padStart(2,'0')
if(!Number.isInteger(n)||n<1||n>12||!['practice','test'].includes(action))throw Error('Use a lesson number from 1 to 12, then practice or test')
const d=path.resolve(folder,tag,'study')
const digest=(s:string|Buffer)=>createHash('sha256').update(s).digest('hex')
const hash=(f:string)=>digest(fs.readFileSync(f))
const write=(name,value)=>fs.writeFileSync(path.join(d,name+'.json'),JSON.stringify(value,null,2)+'\n',{flag:'wx'})
const read=(name)=>JSON.parse(fs.readFileSync(path.join(d,name+'.json'),'utf8'))
const transcript=fs.readFileSync(reference)
if(digest(transcript)!=='daa3546b87999a241ccb3823602d87d9d19e7ac1d65f8e46a1b4c83251ed9853')throw Error('Expected the supplied lesson transcript')
const data=transcript.toString()
const spots=['So the first principle','The second principle','So the third principle','So the fourth animation principle',
'so the next principle of animation is called follow','So the next principle is called slow','The seventh principle','The next principle is called Secondary','the next principle is called timing','the next principle is called exaggeration','the next principle is called solid drawing','The last principle of animation is called appeal'].map(x=>data.toLowerCase().indexOf(x.toLowerCase()))
if(spots.some((v,i)=>v<0||i>0&&v<=spots[i-1]))throw Error('Review transcript boundaries '+spots.join(','))
const fragment=data.slice(spots[n-1],spots[n])
const mod:Lesson=(await import('./'+tag+'.mts')).lesson
let parent={number:0,control:'Home',transcript:digest(transcript)}
if(n>1){
 const prev=path.resolve(folder,String(n-1).padStart(2,'0'))
 const p=(f:string)=>hash(path.resolve(prev,f))
 const report=JSON.parse(fs.readFileSync(path.resolve(prev,'render-normal-P'+String(n-1).padStart(2,'0'),'native.json'),'utf8'))
 if(report.count!==105||report.maxMeanError>1.8)throw Error('Missing OpenToonz review of previous pass')
 parent={number:n-1,freeze:p('study/freeze.json'),results:p('study/results.json'),film:p('film.json'),scene:report.sha256,transcript:digest(transcript)}
}
const specs={kind:mod.kind,heading:'# '+tag+' · '+mod.name,teaching:mod.teaching,metric:mod.metric,seed:mod.seed,language:mod.language,trials:mod.trials??5,
 code:[tag+'.mts',...mod.files],source:{file:'12 Principles of Animation - Transcript.txt',from:spots[n-1],until:spots[n]??data.length,sha256:digest(fragment)},parent}
const cases=(s:number)=>{
 const domains=mod.exercises[s]
 const number=[14,7,10][s]
 const opts=options(mod)
 return Array.from({length:number},(_,i)=>{
    const c=exercise(n,s,i,domains)
    const grades=Object.fromEntries(opts.map(r=>[choice(mod,r),mod.grade(c,r)]))
    return {id:tag+'-'+s+'-'+String(i+1).padStart(2,'0'),hash:digest(JSON.stringify(c)),family:c.family,conditions:c,options:grades}
 })
}
if(action==='practice'){
 fs.mkdirSync(d,{recursive:true})
 write('rules',specs)
 write('train',cases(0));write('validation',cases(1))
}else{
 const seal=read('freeze')
 for(const [f,h] of Object.entries(seal.code))if(hash(path.resolve(base,f))!==h)throw Error('Edited after training '+f)
 if(JSON.stringify(read('rules'))!==JSON.stringify(specs))throw Error('Procedure changed')
 write('test',cases(2))
}
console.log(tag,mod.name,action,options(mod).length,'candidate rules')
