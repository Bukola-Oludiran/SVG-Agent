/** The Last Passenger | Check the body, prop, landing and ground in
 * world space. This command does not draw or keep any PNG files.
 * Usage: node --import tsx examples/life/station/audit.mts [Take.json]
 */
import {readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {dist} from '../../../src/construction/space.ts'
import {captain,type V} from './company.mts'
import {act,takeSchema,type Take} from './score.mts'
import {check,station} from './check.mts'
import {revolution,length} from './turn.mts'
import {single} from './inspect.mts'
import {landed,plan} from './exchange.mts'
import {interval} from './transit.mts'
import {stationEnd} from './leap.mts'

export function audit(input:Take={},tell:(text:string)=>void=()=>{}){
  const settings=takeSchema.parse(input)
  const issues:{t:number,detail:unknown}[]=[]
  function require(t:number,condition:boolean,detail:unknown){
    if(condition)return
    issues.push({t,detail})
    tell(t+' '+JSON.stringify(detail).slice(0,350))
  }
  const {releaseDelay,arrivalDelay}=settings
  const handoff=plan(releaseDelay),catchAt=landed+arrivalDelay
  const metrics={frames:stationEnd,armTests:0,keyPadTests:0,fingerTests:0,birdFeetTests:0,
    maxWristDegrees:0,maxArmLengthError:0,maxKeyGap:0,maxKeySlip:0,maxFingerGap:0,
    maxPerchGap:0,maxPlantedSlip:0,maxStride:0,maxReach:0,maxLoadError:0,steps:0}
  const steps:{who:string,side:string,t:number}[]=[]
  const load:{t:number,share:number,oru:number,sena:number}[]=[]
  const feet=new Map<string,{i:number,p:V}>()
  for(let t=1;t<=stationEnd;t++){
    const f=act(t,settings)
    const result=check(f)
    require(t,result.ok,[...result.faults,...result.hits.slice(0,4)])
    // The first sliver of Sena is visible inside the coach before it
    // finishes docking. She is still separated by the sliding doors.
    if(t>=98&&t<102){
      const r=single(f.sena,station(t))
      require(t,r.ok,[...r.notes,...r.hits.slice(0,4)])
      for(const a of r.arms)result.arms.push({actor:'sena',side:a.side,wrist:a.wristAngle,error:a.error})
    }
    for(const r of result.arms){
      metrics.maxWristDegrees=Math.max(metrics.maxWristDegrees,r.wrist)
      metrics.maxArmLengthError=Math.max(metrics.maxArmLengthError,r.error)
      metrics.armTests++
    }
    for(const r of result.contacts){
      metrics.maxKeyGap=Math.max(metrics.maxKeyGap,r.gap)
      metrics.maxKeySlip=Math.max(metrics.maxKeySlip,r.slip)
      metrics.keyPadTests++
    }
    for(const pad of result.touch??[]){
      metrics.maxFingerGap=Math.max(metrics.maxFingerGap,pad.gap)
      metrics.fingerTests++
    }
    const first=f.load.outgoing.load,second=f.load.incoming.load
    // Pad pressure includes opposed gripping forces. Count the share
    // of the key borne by each glove only once.
    const byGlove=new Map(result.contacts.map(q=>[q.actor,q.weight]))
    const total=[...byGlove.values()].reduce((n,q)=>n+q,0)
    metrics.maxLoadError=Math.max(metrics.maxLoadError,Math.abs(1-total))
    require(t,Math.abs(total-1)<1e-7&&first>=0&&second>=0&&Math.abs(1-first-second)<1e-8,'Key weight')
    require(t,f.holder===(t<handoff.transfer?'oru':'sena'),'Primary key drawing')
    if(t>=handoff.meet&&t<=handoff.clear)load.push({t,share:f.load.share,
      oru:result.contacts.filter(p=>p.actor==='oru').length,sena:result.contacts.filter(p=>p.actor==='sena').length})
    if(t>=catchAt){
      require(t,f.pip.contact!==undefined&&f.pip.toes.length===2&&f.passenger.pads.length===2,'Perch')
      f.passenger.pads.forEach((point,i)=>{
        metrics.maxPerchGap=Math.max(metrics.maxPerchGap,dist(point,f.pip.toes[i]!))
        metrics.birdFeetTests++
      })
      if(t>=catchAt+2)require(t,f.passenger.load===1,'Bird weight')
    }
    if(t===781)feet.clear() // cut to the carriage interior
    for(const actor of t<98?[f.oru,f.ama]:[f.oru,f.ama,f.sena]){
      for(const side of ['left','right'] as const){
        const mark=actor.marks[side]
        const {i,pad}=mark.print
        const id=actor.who+'-'+side,last=feet.get(id)
        // The target footprint switches just after toe-off. The step
        // number changes later at heel strike. Compare marks on the
        // first event and count the weight changes on the second.
        if(last&&actor.who==='sena')metrics.maxStride=Math.max(metrics.maxStride,dist(last.p,pad))
        if(last&&last.i!==i){
          steps.push({who:actor.who,side,t})
          if(actor.who==='sena')metrics.steps++
        }
        feet.set(id,{i,p:pad})
        metrics.maxPlantedSlip=Math.max(metrics.maxPlantedSlip,mark.slip)
        if(actor.who==='sena'){
          const chain=actor.actor[side].report
          metrics.maxReach=Math.max(metrics.maxReach,dist(chain.shoulder,chain.wrist))
        }
      }
    }
    if(t%30===0)tell('Checked '+t+' / '+stationEnd)
    if(t%60===0)global.gc?.()
  }
  require(stationEnd,metrics.maxReach<=captain.motion.reach&&metrics.maxStride>0&&metrics.maxStride<=captain.motion.stride,'Sena movement range')
  require(stationEnd,metrics.maxPlantedSlip<1e-6&&metrics.maxPerchGap<1e-7,'Support')
  require(stationEnd,handoff.clear-handoff.release<=captain.motion.offer,'Release time')
  const turn={frames:length,degrees:0,minAnkleSpacing:Infinity,minGrounded:2,maxSlip:0}
  const start=revolution(1).yaw
  for(let t=1;t<=length;t++){
    const r=revolution(t),v=single(r.p)
    require(t,v.ok&&r.support>0&&r.lean>.96,['Turn',...v.notes,...v.hits.slice(0,3)])
    turn.minAnkleSpacing=Math.min(turn.minAnkleSpacing,r.spacing)
    turn.minGrounded=Math.min(turn.minGrounded,r.support)
    turn.maxSlip=Math.max(turn.maxSlip,r.slip)
    turn.degrees=r.yaw-start
    if(t%30===0)tell('Turn '+t+' / '+length)
  }
  require(length,Math.abs(turn.degrees-360)<1e-6&&turn.maxSlip<1e-6,'Full revolution')
  const intervals=[interval(1,43),interval(197,306+releaseDelay,releaseDelay)]
  for(const w of intervals)require(w.last,w.faults.length===0,w.faults.slice(0,3))
  return {ok:!issues.length,settings,units:'head heights, degrees, frames at 30 fps',handoff,catchAt,
    metrics,steps,turn,intervals,load,issues}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const file=process.argv[2]
  const report=audit(file?JSON.parse(readFileSync(file,'utf8')):{},t=>console.error(t))
  console.log(JSON.stringify(report,null,2))
  if(!report.ok)process.exitCode=1
}
