/** Different inputs in train, validation and the sealed transfer set.
 * Direct the work using the lesson text. Measure the physical trace
 * produced by each choice without consulting the Home result. */
export type Rule=Record<string,string>
export type Grades={soft:number,hard:number,[key:string]:number}
export type Case={family:string,scale:number,fps:number,speed:number,load:number,angle:number,seed:number,index:number}
export type Lesson={
 name:string,teaching:string,metric:string,kind:string,seed:Rule,language:Record<string,Record<string,string>>,
 files:string[],trials?:number,exercises:[string[],string[],string[]],
 grade:(c:Case,r:Rule)=>Grades,
}
export const cap=(t:number)=>Math.max(0,Math.min(t,1))
export const pos=(x:number)=>Math.max(x,0)
export const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length
export const total=(values:number[])=>values.reduce((a,b)=>a+b,0)
export const rms=(values:number[])=>Math.sqrt(mean(values.map(x=>x*x)))
export const interval=(x:number,a:number,b:number)=>pos(a-x)+pos(x-b)
export const delta=(v:number[])=>v.slice(1).map((n,i)=>n-v[i])
export const mag=(v:number[])=>Math.max(...v.map(n=>Math.abs(n)))
export const trace=(n:number,fn:(f:number)=>number)=>Array.from({length:n},(_,i)=>fn(i))
export const fix=(n:number)=>+n.toFixed(8)
export function values(soft:number,ok:boolean,props:Record<string,number>):Grades{
 const entry:any={soft:cap(soft),hard:+ok,...props}
 for(const [k,v] of Object.entries(entry)){
    if(typeof v!=='number'||!Number.isFinite(v))throw Error('Invalid measure '+k)
    entry[k]=fix(v)
 }
 return entry
}
// An independent low-discrepancy sequence. Always start the transfer
// cases in their own interval with distinct families and clock values.
export function exercise(n:number,s:number,i:number,families:string[]):Case{
 const seed=104729*n+6871*s+97*i
 const u=(k:number)=>{const a=Math.sin((seed+k*73.057)*.73)*4593.53;return a-Math.floor(a)}
 return {family:families[i%families.length],scale:fix(55+179*u(1)),fps:(s===2?[18,25,50,60]:[24,24,30,48])[i%4],speed:fix(.78+.51*u(3)),load:fix(.61+.65*u(4)),angle:fix(-28+57*u(5)),seed,index:i}
}
export function options(lesson:Lesson){
 const fields=Object.keys(lesson.seed)
 return fields.reduce((a,k)=>a.flatMap(q=>Object.keys(lesson.language[k]).map(v=>({...q,[k]:v}))),[{} as Rule])
}
export function choice(lesson:Lesson,cfg:Rule){return Object.keys(lesson.seed).map(k=>cfg[k]).join('/')}
export function engine(...names:string[]){return names.map(f=>'../../../src/motion/acting/'+f+'.ts')}

