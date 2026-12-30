import {type Key,chart,segment} from './score'
export type Division={structure:'ends'|'extremes'|'breakdowns',accents:'copied'|'flow'|'scatter'}
export type Poses={keys:Key[];extremes?:Key[];breakdowns?:Key[]}
export function plan(poses:Poses,rule:Division):Key[]{
 const selected=[...poses.keys]
 if(rule.structure!=='ends')selected.push(...poses.extremes??[])
 if(rule.structure==='breakdowns')selected.push(...poses.breakdowns??[])
 selected.sort((a,b)=>a[0]-b[0])
 if(!selected.length||selected.some(([x,y],i)=>!Number.isFinite(x+y)||i>0&&selected[i-1]![0]===x))
   throw Error('Supply one finite drawing per position in the chart')
 return selected
}
/** A tangent shared by adjacent in-betweens. Stop it at an extreme. */
export function inbetween(f:number,keys:Key[]){
 const {a,b,t}=segment(f,keys)
 if(a===b||!t)return keys[a]![1]
 const slope=(i:number)=>(keys[i+1]![1]-keys[i]![1])/(keys[i+1]![0]-keys[i]![0])
 function tangent(i:number){
    if(!i)return slope(0)
    if(i===keys.length-1)return slope(i-1)
    const m=slope(i-1),n=slope(i)
    return m*n<=0?0:2*m*n/(m+n)
 }
 const width=keys[b]![0]-keys[a]![0]
 return chart(f,keys,1)+width*t*(1-t)*((1-t)*tangent(a)-t*tangent(b))
}
/** Straight ahead, indexed by absolute frame. Treat each update as a
 * new drawing. A prefix is invariant if more frames are appended. */
export function flutter(count:number,fps:number,seed:number,rule:Division){
 if(!Number.isInteger(count)||count<0||!Number.isFinite(fps)||fps<=0||!Number.isInteger(seed))
   throw Error('Check the duration, frame rate or seed')
 let w=0,ink=0
 const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/2147483648-1}
 const h=24/fps
 const steps=Math.max(1,Math.ceil(h))
 const dt=h/steps
 return Array.from({length:count},()=>{
   for(let j=0;j<steps;j++){
      const u=rand()
      w+=dt*(-.29*w-.105*ink)+Math.sqrt(dt)*.26*u
      ink+=dt*w
      if(rule.accents==='scatter')ink=u
      if(rule.accents==='copied')ink=0
   }
   return Math.tanh(ink)
 })
}
