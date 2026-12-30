/** Fit the step before the captain crosses the parapet. Use the same
 * door width and travel here and on the locomotive. */
import {stageAt,lip,road} from '../return/set.mts'
import {placement,at,ease,type V} from './company.mts'
import {type SetParts} from '../../../src/construction/contact/scenery.ts'
import {type Frame} from './score.mts'
import {door} from './blocking.mts'
import {inspectPair,measure} from '../../../src/construction/performance/inspect.ts'
import {partners,placeSolid,touching} from '../../../src/construction/contact/solids.ts'
import {betweenActors} from '../../../src/construction/contact/panels.ts'
import {single} from './inspect.mts'

export const half=2.154
export const travel=(t:number)=>t>=103?0:Math.max(0,103-t)**2*.0161
export const panel=(t:number)=>ease(t,96,117)
export const gateTime=(t:number)=>at(t)([1,240],[318,172],[342,168],[359,148],[366,142],[372,158],[380,172],[708,172],[734,159],[748,141],[758,119],[774,94])
export function station(t:number):SetParts{
  const set=stageAt(gateTime(t))
  const x=door[0],z=door[2]
  const box=(name:string,x:number,y:number,z:number,w:number,h:number,d:number)=>({name,frame:placement([x,y,z],0),kind:'box' as const,size:[w,h,d] as V})
  const walls=set.walls.filter(w=>w.name!=='parapet -1')
  for(const s of [-1,1]){
    const e=s<0?-25:17,a=x+s*half
    walls.push(box('platform edge '+s,(a+e)/2,lip/2,-road+.124,Math.abs(e-a),lip,.248))
    walls.push(box('sliding door '+s,x+travel(t)+s*(half/2+half*panel(t)),4.248,z,half,8.496,.194))
  }
  return {walls,ceiling:0,floor:p=>{
    const base=set.floor(p)!,extra=Math.min(half-Math.abs(p[0]-x),p[2]+8.828,-p[2]+1.872)
    return {...base,name:extra>base.edge?'carriage':'stone',edge:Math.max(base.edge,extra)}
  }}
}
export function saloon():SetParts{
  return {ceiling:0,floor:([x,,z])=>({name:'cabin',top:0,depth:1.1,edge:Math.min(7.654-Math.abs(x),3.25-Math.abs(z+.92))}),
    walls:[2.33,-4.17].map((z,i)=>({kind:'box',size:[15.308,10,.103],name:'observation window '+i,frame:placement([0,5,z],0)}))}
}
export function check(f:Frame){
  const {t,holder,load,key}=f,set=t>780?saloon():station(t)
  const people=t<102?[f.oru,f.ama]:[f[holder],f[holder==='oru'?'sena':'oru'],f.ama]
  const rows=people.map((p,i)=>({p,...single(p,set,i===0)}))
  const main=rows[0]!
  const hits:unknown[]=[],faults:string[]=[]
  const contacts:ReturnType<typeof measure>['contacts']=[]
  if(Math.abs(load.incoming.load+load.outgoing.load-1)>1e-9)faults.push('Load')
  for(const [i,r] of rows.entries()){
    const {p,q,hands}=r
    faults.push(...r.notes.map(note=>p.who+' '+note))
    hits.push(...r.hits.map(h=>({...h,actor:p.who})))
    if(p.who!=='ama'){
      const tested=measure(p,hands,main.p,main.hands,{key,load})
      faults.push(...tested.failures)
      contacts.push(...tested.contacts)
    }
    for(const k of rows.slice(i+1)){
      hits.push(...partners(q,k.q,p.place,k.p.place).hits)
      hits.push(...betweenActors(hands,p.place.world,k.hands,k.p.place.world))
      for(const metal of q.arms)if(metal.tag==='key'){
        const moved=placeSolid(metal,v=>k.p.place.local(p.place.world(v)))
        for(const s of k.q.all)if(s.tag==='body'||s.tag==='leg'||s.tag==='belt'){
          const hit=touching(moved,s)
          if(hit)hits.push({actor:k.p.who,side:'key',...hit})
        }
      }
    }
  }
  const fingers=f.touch?inspectPair(f.oru,f.ama,{touch:f.touch,exact:false}):undefined
  const touch=fingers?.touch
  if(fingers)faults.push(...fingers.faults)
  const arms=rows.flatMap(r=>r.arms.map(a=>({actor:r.p.who,side:a.side,wrist:a.wristAngle,error:a.error})))
  if(f.pip.contact!==undefined&&f.pip.contact>1e-7)faults.push('The visitor lost his perch')
  return {ok:!hits.length&&!faults.length,hits,faults,contacts,arms,touch}
}
