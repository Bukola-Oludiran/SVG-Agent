/** Small search over how much an uncertain bend and wrist should turn
 * each segment. 65% shoulder, 35% arm, one sample per posed body. */
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {stage} from '../../../src/construction/life/model.ts'
import {bindShape,topology} from '../../../src/construction/life/bind.ts'
import {transforms} from '../../../src/construction/life/surface.ts'
const [folder,targets,dest]=process.argv.slice(2)
const read=(f:string)=>JSON.parse(readFileSync(f,'utf8'))
const bones=topology().drivers
function load(group:string){
 const {weights,records,indices}=read(join(targets!,group+'.json')) as {weights:number[],records:string[],indices:number[]}
 const buffer=readFileSync(join(targets!,group+'.f32'))
 const truth=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/4)
 const samples=records.map(f=>{
   const v=stage({format:'life-drawing/v1',actor:'oru',pose:read(join(folder!,group,'inputs',f))})
   return {p:v.joints,rest:bindShape(v.job.pose)}
 })
 return function evaluate(rolls:number[]){
   let cost=0,k=0
   for(const {p,rest} of samples){
     const m=transforms(rest.points,p,rolls)
     for(let i=0;i<indices.length;i++){
       const idx=indices[i]!,r=rest.xyz[idx]!
       const a=r[0],b=r[1],c=r[2]
       let x=0,y=0,z=0
       for(let j=8*idx;j<8*idx+4;j++){
         const w=bones[j+4]!/255
         if(!w)continue
         const q=m[bones[j]!]!
         x+=w*(a*q.x[0]+b*q.y[0]+c*q.z[0]+q.offset[0])
         y+=w*(a*q.x[1]+b*q.y[1]+c*q.z[1]+q.offset[1])
         z+=w*(a*q.x[2]+b*q.y[2]+c*q.z[2]+q.offset[2])
       }
       x-=truth[k++]!;y-=truth[k++]!;z-=truth[k++]!
       cost+=weights[i]!*Math.sqrt(x*x+y*y+z*z)
     }
   }
   if(k!==truth.length)throw Error('Inconsistent training set')
   return cost*100/(7.4*samples.length)
 }
}
const train=load('train'),valid=load('validation')
const trials:number[][]=[]
let best=[0,0,0,0],cost=Infinity
function assess(q:number[]){
  const t=train(q),v=valid(q)
  trials.push([t,v,...q])
  if(t<cost){cost=t;best=q}
}
assess(best)
assess([.18,.56,.34,.81])
for(const stride of [.2,.1,.05]){
  for(const j of [0,1,2,3]){
    const base=best.slice()
    for(let i=-6;i<=6;i++){
      const p=base.slice()
      p[j]=Math.round((p[j]!+i*stride)*100)/100
      if(p[j]!<0||p[j]!>1.4||!i)continue
      assess(p)
    }
  }
}
console.log('Unrolled',trials[0],'initial',trials[1])
console.log('Training minimum',cost,'Validation',valid(best),'choice',best,'length',trials.length)
writeFileSync(dest!,JSON.stringify({choice:best,columns:['train','validation','proximal arm','distal arm','proximal forearm','distal forearm'],trials},null,2)+'\n')
