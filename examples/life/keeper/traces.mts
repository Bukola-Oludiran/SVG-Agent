/** Screen-space paths for the projection room. Reset trails at a cut.
 * Only fill a mark on support or true three-dimensional contact. */
import type {P} from '../../../src/construction/space.ts'
import {act} from './scene.mts'
import {frames,second,type Take} from './timeline.mts'
import {castOnBridge} from './bridge.mts'
import {fishFlight,fishPass} from './fish.mts'
import {ranges} from './inspect.mts'
import {speaking} from './spark.mts'
import {lidAt} from './wake.mts'

export type PathMark={id:0|1|2|3,solid?:boolean,points:number[]}
export type Trail={marks:PathMark[],focus:string}
export function paths(edit:Take={},start=1,end=frames){
  const previous=new Map<string,P[]>(),traces:Trail[]=[]
  let shot=''
  for(let t=start;t<=end;t++){
    const {frame:f,pair,pip,v}=act(t,{edit}),{id}=f
    if(shot!==id){previous.clear();shot=id}
    const marks:PathMark[]=[]
    const trace=(key:string,id:PathMark['id'],p:P,solid=false,span=12)=>{
      const queue=previous.get(key)??[]
      previous.set(key,queue)
      queue.push(p)
      if(queue.length>span)queue.shift()
      if(queue.every(([x,y])=>x<-40||x>1960||y<-40||y>1120))return
      const points=queue.flat().map(Math.round)
      marks.push({id,solid,points})
    }
    let focus='Follow the gold trail to the tip of Pip’s beak.'
    if(id==='door'||id==='arrival'){
      const a=pair!
      for(const c of [a.o,a.a])for(const s of ['left','right'] as const){
        const boot=c.m.feet[s],n=c.a?1:0,k=c.who+s
        trace(k,n,c.plate.project(boot.ankle))
        if(boot.contact)trace(k+'pivot',n,c.plate.project(boot.contact),true,1)
      }
      if(id==='door'){
        const {plate,q}=castOnBridge(f,a).bird
        trace('bridge',2,plate.flat(q.beak))
      }
      focus='The trails follow both ankles. A filled dot marks a planted boot.'
      if(id==='arrival'&&t>110){
        focus='Watch the wrists rise after the boots settle.'
        for(const c of [a.o,a.a])trace(c.who+'wrist',c.a?1:0,c.plate.project(c.actor.right.chain.c))
      }
    }
    if(id==='answer'||id==='laugh'||id==='spark'||id==='offer'){
      const a=pair!
      if(id!=='spark'&&id!=='offer')trace('hand',0,a.o.plate.project(a.o.actor.right.chain.c))
      trace('gem',1,a.gem)
      focus='The blue trail follows the jewel in Ama’s key.'
      if(id==='laugh'&&t<=968){
        trace('fish',3,fishPass(t))
        focus='Watch the arc of the fish as it passes between them.'
      }
    }
    if(id==='whistle'){
      trace('mouth',0,speaking(pair!.o))
      focus='The breath starts at Oru’s lips. The light leaves in three pulses.'
    }
    const dock=ranges.some(q=>q.land<=t&&t<=q.leave)
    if(pip?.goal){
      if(pip.target==='tooth')trace('minute',3,pip.goal)
      focus=dock?(pip.target==='jewel'?'Pip is touching the jewel.':'Pip is pushing the minute hand.'):'The gold dot fills when the beak touches its target.'
    }
    if(pip)trace('bird',2,pip.tip,dock)
    if(id==='eye'){
      const l=lidAt(t)
      trace('eye',3,[v.eye[0]+l.x*v.z,v.eye[1]+l.y*v.z])
      focus='The eye opens before it turns to find the two visitors.'
    }
    if(id==='fountain'){
      trace('vent',3,v.vent)
      if(t>903)trace('big',3,fishFlight(v.vent)(t))
      focus='Find the first large fish as it leaves the plume.'
    }
    if(id==='reveal'||id==='morning'){
      trace('tail',3,v.project(v.w.spine.rings.at(-1)!.p))
      focus='Compare the beak in gold with the last tail joint in rose.'
    }
    traces.push({marks,focus})
  }
  return traces
}
export const guides=()=>({main:paths(),b:paths(second,391,672)})
