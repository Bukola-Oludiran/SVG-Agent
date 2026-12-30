import {type V} from '../../../src/construction/space.ts'
import {bend} from '../../../src/construction/travel/course.ts'
import {type Strike,stride,bound,sprint} from '../../../src/construction/travel/stride.ts'
import {cue,type Marks} from '../../../src/construction/winding/timing.ts'
export const bendRadius=238
export const road=bend(bendRadius,-22)
export const slab=3.24,rise=.594,landing=8.96,first=landing+6*slab,count=12
export const heightAt=(s:number)=>rise*Math.max(0,Math.min(count,1+Math.floor((s-first+1.37)/slab)))
export const stone=(s:number,x=0,y=0):V=>road(s,x,heightAt(s)+y).p
export const speed:Marks=[[-10,-10],[338,338],[365,365],[376,373.5],[413,385.6],[426,393],[444,411],[810,777],[900,867]]
export const worldTime=(t:number)=>t<338?t:t>444?t-33:cue(t,...speed)
export function exposure(time:number){
  let lo=0,hi=800
  for(let j=0;j<30;j++){
    const m=(lo+hi)/2
    if(worldTime(m)>time)hi=m
    else lo=m
  }
  return (lo+hi)/2
}
export function course(ama:boolean){
  const plan:Strike[]=[]
  function step(i:number,t:number,s:number,leap?:number){
    const lane=ama?cue(t,[30,2.19],[101,2.173],[151,1.846],[213,2.27],[260,2.18],[334,1.854],[374,1.974],[398,2.21],[552,1.99],[612,1.93],[672,2.421],[765,2.01]):
      cue(t,[30,-1.454],[114,-1.773],[175,-2.079],[221,-1.768],[287,-2.088],[364,-1.975],[388,-1.856],[564,-1.887],[642,-2.1],[702,-2.432],[765,-2.116])
    plan.push({t,s,lane,leap,side:(i+(ama?1:0))%2===0?'left':'right',h:heightAt(s)})
  }
  // Their steps gain and lose on each other without changing the lip
  // of the gap. Different foot leads and compression stay in force.
  for(let i=-34;i<=0;i++){
    const k=i/30
    const lag=ama?10+2.3*Math.sin(k*12)-1.4*Math.sin(k*18):1.241*Math.sin(k*10)
    step(i,364+10*i+lag,3.612*i-.55*Math.sin(k*11),i===0?(ama?1.305:1.61):undefined)
  }
  for(let i=1;i<=37;i++){
    const n=i-1
    const s=landing+n*slab+.276*Math.sin(.72*n)*(ama?-1:1)
    const lag=ama?10.36+2.14*Math.sin(n*.47)-cue(n,[12,0],[16,2.76],[19,9.08],[21,10.141],[24,8.8],[30,6.2]):-1.545*Math.sin(.42*n)
    step(i,388+n*10.85+lag,s)
  }
  return stride(road,plan,ama?bound:sprint)
}
export const oruRun=course(false),amaRun=course(true)
