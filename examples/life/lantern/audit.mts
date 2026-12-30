/** Run one range, or parallelise with a single shared boundary exposure.
 * Fail on any unresolved sweep. Exposures are discarded as we go. */
import {pathToFileURL} from 'node:url'
import {type V,dist} from '../../../src/construction/space.ts'
import {act} from './score.mts'
import {type Load} from './motion.mts'
import {study} from './shots.mts'
import {inspect,interval,type Inspection} from './check.mts'
export function audit(load:Load,first:number,last:number,tell=(msg:string)=>{void msg}){
  const [a,b]=load==='heavy'?[91,1230] as const:[study.first,study.last] as const
  if(![first,last].every(Number.isInteger)||first<a||last>b||first>=last)throw Error('Check audit range')
  let before:Inspection|undefined
  const errors:{t:number,reason:unknown}[]=[]
  const events:{t:number,who:string,side:string,print:number}[]=[]
  const feet=new Map<string,V>(),roll=[Infinity,-Infinity]
  const counts={frames:0,adjacent:0,tests:0,pairs:0,triangles:0,splits:0,plants:0,contacts:0}
  const max={wristDegrees:0,drift:0,armError:0,floorError:0,pixelError:0,pivotError:0,gripGap:0,axialSlip:0}
  const bounds:Record<string,number>={}
  let clearance=Infinity
  function issue(t:number,reason:unknown){
    errors.push({t,reason})
    tell(t+' '+JSON.stringify(reason).slice(0,440))
  }
  for(let t=first;t<=last;t++){
    try{
      const f=act(t,load),r=inspect(f)
      for(const s of r.errors)issue(t,s)
      counts.frames++
      max.wristDegrees=Math.max(max.wristDegrees,r.maxWrist)
      max.armError=Math.max(max.armError,r.armError)
      max.floorError=Math.max(max.floorError,r.floorError)
      max.pixelError=Math.max(max.pixelError,r.pixelError)
      max.pivotError=Math.max(max.pivotError,r.pivotError)
      max.drift=Math.max(max.drift,r.slip)
      roll[0]=Math.min(roll[0]!,r.roll);roll[1]=Math.max(roll[1]!,r.roll)
      clearance=Math.min(clearance,r.underGlass)
      for(const p of r.hand.received){
        max.gripGap=Math.max(max.gripGap,Math.abs(p.clearance))
        max.axialSlip=Math.max(max.axialSlip,p.slip)
        counts.contacts++
      }
      for(const s of r.contactRows){
        counts.plants++
        const {who,side,mark,where,print}=s,id=[who,side,mark,print].join('.')
        const prev=feet.get(id)
        if(prev){
          const drift=dist(prev,where)
          max.drift=Math.max(max.drift,drift)
          if(drift>1e-7)issue(t,'Plant slid on '+id)
        }else{
          if(mark==='heel'&&t>first)events.push({t,who,side,print})
          feet.set(id,where)
        }
      }
      if(before){
        const sweep=interval(before,r)
        counts.adjacent++
        for(const s of sweep.swept){
          counts.tests++
          counts.pairs+=s.pairs
          counts.triangles+=s.triangles
          counts.splits+=s.splits
          bounds[s.region]=Math.min(bounds[s.region]??Infinity,s.bound)
        }
        for(const s of sweep.errors)issue(t,s)
      }
      before=r
    }catch(error){
      issue(t,String(error))
      before=undefined
    }
    if((t-first)%15===0)tell('checked '+t+' / '+last)
  }
  const ok=errors.length===0&&counts.adjacent===last-first
  return {ok,load,first,last,counts,bounds,max,clearance,roll,events,errors}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [load='heavy',first,last]=process.argv.slice(2)
  if(load!=='heavy'&&load!=='light')throw Error('Use light or heavy')
  const result=audit(load,Number(first??(load==='light'?study.first:91)),
    Number(last??(load==='light'?study.last:1230)),console.error)
  console.log(JSON.stringify(result))
  if(!result.ok)process.exitCode=1
}
