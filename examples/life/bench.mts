/** Calibrate possible instructions on training poses. Do not read a
 * held-out cue or answer during calibration. Use the actual SVG solver. */
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {type V,dist,sub,length,lerp} from '../../src/construction/space.ts'
import {cues,links,lifeCues,sight,bend,signs,poleTerms,reject,safe,type ChainCues,type Recipe} from '../../src/construction/life/cues.ts'
import {plane,stations,edgeTerms,widths} from '../../src/construction/life/section.ts'
import split from './split.json'
const dir=resolve(process.argv[2]!)
if(existsSync(resolve(dir,'freeze.json')))throw Error('Use an unsealed directory for calibration.')
type Cue={key:string,q:ChainCues,b:V,surface:number[][][],eyes:V[]}
const write=(name:string,v:unknown)=>writeFileSync(resolve(dir,name+'.json'),JSON.stringify(v)+'\n',{flag:'wx'})
function load(part:'train'|'validation'){
  const group=split.splits[part],eyes=group.cameras.map(([a,e])=>sight(a!,e!))
  const rows:Cue[]=[]
  const read=(path:string)=>JSON.parse(readFileSync(resolve(dir,part,path+'.json'),'utf8'))
  for(const actor of group.bodies)for(const pose of group.poses){
    const key=actor+'--'+pose
    const input=lifeCues.parse(read('inputs/'+key)),truth=read('truth/'+key)
    for(const link of links)rows.push({key,q:cues(input,link),b:truth[link].joint,surface:truth[link].widths,eyes})
  }
  return rows
}
/** Ridge regression with several simultaneous right hand sides. */
function ridge(rows:{x:number[],y:number[],weight:number}[],penalty:number){
  const n=rows[0]!.x.length,m=rows[0]!.y.length
  const matrix=Array.from({length:n},()=>Array<number>(n+m).fill(0))
  for(const {x,y,weight} of rows){
    const b=x.concat(y)
    for(let j=0;j<n;j++){
      const a=matrix[j]!,v=x[j]!*weight
      for(let k=0;k<b.length;k++)a[k]=a[k]!+b[k]!*v
    }
  }
  for(let j=0;j<n;j++)matrix[j]![j]=matrix[j]![j]!+penalty*rows.length
  for(let j=0;j<n;j++){
    const a=matrix[j]!,scale=a[j]!
    if(scale<=0)throw Error('Invalid regularization.')
    for(let k=j;k<n+m;k++)a[k]=a[k]!/scale
    for(let i=0;i<n;i++)if(i!==j){
      const b=matrix[i]!,v=b[j]!
      for(let k=j;k<n+m;k++)b[k]=b[k]!-v*a[k]!
    }
  }
  return Array.from({length:m},(_,i)=>matrix.map(row=>row[n+i]!)).flat().map(n=>+n.toFixed(10))
}
function fitBend(rows:Cue[],mode:string,penalty:number):Recipe{
  if(mode==='force'||mode==='aim')return {mode}
  const data=rows.flatMap(({q,b})=>{
    const basis=poleTerms(q,mode)
    const offset=reject(sub(b,q.a),q.n),importance=length(offset)/(q.upper+q.lower)
    const target=safe(offset)
    return [0,1,2].map(axis=>({x:basis.map(v=>v[axis]!),y:[target[axis]!],weight:importance*5}))
  })
  return {mode,penalty,coeff:ridge(data,penalty)}
}
function fitInk(rows:Cue[],mode:string,penalty:number):Recipe{
  if(mode==='force'||mode==='taperOnly')return {mode}
  const data=rows.flatMap(({q,b,eyes,surface})=>eyes.flatMap((eye,k)=>{
    const p=plane(q,b,eye),width=q.thick+q.thin
    return signs.map((s,i)=>({
      x:edgeTerms(q,p,s,mode),y:stations.map((t,n)=>(surface[k]![n]![i]!-lerp(q.thick,q.thin,t))/width),weight:1,
    }))
  }))
  return {mode,penalty,coeff:ridge(data,penalty)}
}

type Grid=Record<string,Record<string,Recipe>>
type Scores=Record<string,Record<string,Record<string,number>>>
const avg=(items:number[])=>items.reduce((a,b)=>a+b,0)/items.length
const tags=['elbow','knee','forearm','calf'] as const
function error(row:Cue,r:Recipe,hinge:boolean){
  const {q,eyes,b,surface}=row
  if(hinge){
    const d=bend(q,r).joint
    const e=eyes.map(eye=>length(reject(sub(b,d),eye)))
    return .5*(dist(d,b)+avg(e))/(q.upper+q.lower)
  }
  const losses:number[]=[]
  for(const [k,eye] of eyes.entries()){
    const section=plane(q,b,eye)
    for(const [j,s] of signs.entries()){
      const estimates=widths(q,section,s,r)
      for(const [i,x] of estimates.entries())losses.push(Math.abs(surface[k]![i]![j]!-x)/(q.thick+q.thin))
    }
  }
  return avg(losses)
}
const train=load('train'),valid=load('validation')
const table:Grid={}
const scores:{train:Scores,validation:Scores}={train:{},validation:{}}
for(const tag of tags){
  const arm=tag==='elbow'||tag==='forearm',hinge=tag==='elbow'||tag==='knee'
  const rows=train.filter(r=>r.q.arm===arm),val=valid.filter(r=>r.q.arm===arm)
  const modes=hinge?['force','aim','basic','frame','flex','turn','broad']:['force','taperOnly','mean','taper','turn','plane','joint']
  table[tag]={}
  for(const [n,mode] of modes.entries())for(const penalty of n<2?[0]:[.006,.0005]){
    const key=mode+(penalty===.0005?'Fine':'')
    const candidate=(hinge?fitBend:fitInk)(rows,mode,penalty)
    table[tag]![key]=candidate
    const rate=(r:Cue[],dest:Scores)=>{
      const values=r.map(row=>{
        const loss=error(row,candidate,hinge)
        if(!Number.isFinite(loss))throw Error(row.key+' gave an invalid measurement.')
        const entry=(dest[row.key]??={})[tag]??={}
        entry[key]=(entry[key]??0)+loss/2
        return loss
      })
      return (avg(values)*100).toFixed(4)
    }
    console.log(tag,key,rate(rows,scores.train),rate(val,scores.validation))
  }
}
write('candidates',table)
for(const name of ['train','validation'] as const)write(name+'-scores',scores[name])
