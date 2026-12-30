/** Diagnostic overlay only. The renderer accepts life-pose/v1 and has
 * no path to these observations. Reference and predicted endpoints use
 * the same projected wrist or ankle, even when the IK limit is active. */
import {z} from 'zod'
import {links,type Link} from './cues'
import {measured} from './guide'
import {type Stage} from './model'
import {type P,between,group,perp,plus,unit,diff,len,tools} from './ink'
import {vec} from '../space'

const value=z.number().finite()
const width=z.tuple([value,value])
const observation=z.object({joint:vec,widths:z.array(z.tuple([width,width,width])).min(1)}).strict()
export const marksSchema=z.object({
  leftArm:observation,leftLeg:observation,rightArm:observation,rightLeg:observation
}).strict()
export type Marks=z.output<typeof marksSchema>
export function marks(v:Stage,reference:Marks,i:number,key:Link){
  const ref=reference[key],b=v.pt(ref.joint),o=v.limbs[key],c=v.pt(o.c)
  const normal=perp(unit(diff(c,b)))
  const rings=ref.widths[i]
  if(!rings)throw Error('Reference measurements are missing for this camera.')
  const edge=measured(v,key)
  const compare=rings.map(([lo,hi],j)=>{
    const t=(j+1)/4,mid=between(b,c,t)
    // Compute the target in 2D, independent of section.ts.
    const left=plus(mid,normal,-lo*100),right=plus(mid,normal,hi*100)
    const a=edge(1,t),d=edge(-1,t)
    const gap=(p:P,q:P)=>len(diff(p,q))
    const direct=gap(a,left)+gap(d,right)
    const reverse=gap(a,right)+gap(d,left)
    return {left,right,a,d,distance:Math.min(direct,reverse)/2}
  })
  const joint=len(diff(b,v.pt(o.b)))
  return {a:v.pt(o.a),b,c,guess:v.pt(o.b),joint,compare}
}
export function overlay(v:Stage,reference:Marks,i:number,mode:'both'|'source'|'estimate'='both'){
  const {dot,line}=tools({...v,job:{...v.job,pass:'lines'}})
  const warm='#d0441b',teal='#007e85',paper='#fffdf6'
  const stroke=(p:P[],color:string,w=1.8)=>line(p,w+2.6,paper,0)+line(p,w,color,0)
  let out=''
  for(const key of links){
    const m=marks(v,reference,i,key)
    if(mode!=='estimate'){
      out+=stroke([m.a,m.b,m.c],warm,1.687)
      for(const {left,right} of m.compare){
        out+=stroke([left,right],warm,1.19)
        for(const p of [left,right])out+=dot(p,3.117,warm,1,3.117,0,paper)
      }
      out+=dot(m.b,7.427,paper,2.156,7.427,0,warm)+dot(m.b,2.337,warm)
    }
    if(mode!=='source'){
      if(mode==='both'&&m.joint>10)out+=stroke([m.guess,m.b],'#514d69',1.158)
      out+=stroke([m.a,m.guess,m.c],teal,1.869)
      for(const {a,d} of m.compare){
        out+=stroke([a,d],teal,1.16)
        for(const p of [a,d])out+=dot(p,3.059,teal,1.17,3.059,0,paper)
      }
      out+=dot(m.guess,5.46,teal,1.489,5.46,0,paper)
    }
    for(const p of [m.a,m.c])out+=dot(p,3.612,paper,1.31,3.612,0,'#493952')
  }
  return group('measurement-overlay',out)
}
