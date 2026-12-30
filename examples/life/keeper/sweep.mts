/** A range is inclusive. Keep the original clock and re-solve the pose
 * at each sample rather than blending two snapshots in image space. */
import {trace,transit,castTransit,wallTransit,type Trace} from '../../../src/construction/contact/transit.ts'
import {sweep} from '../../../src/construction/contact/rules.ts'
import {frameAt,involves,shots,frames,type Take} from './timeline.mts'
import {actors} from './acting.mts'
import {contacts} from './contact.mts'
import {setAt} from './ground.mts'
import type {ArmPose} from '../../../src/construction/contact/chord.ts'
import {motionPanels,panelTransit,type PanelTest,type PanelSnapshot} from '../../../src/construction/contact/motion.ts'

export function inspectRange(first:number,last:number,steps=2,edit:Take={},onSample?:(value:Sample)=>void,tests:readonly PanelTest[]=[]){
  if(!Number.isInteger(first)||!Number.isInteger(last)||last<first||first<1||last>frames||
      !Number.isInteger(steps)||steps<1||steps>64)throw Error('Check the frame range and sample count')
  const faults:{t:number,why:string[]}[]=[]
  const panelChecks=new Map<string,{actor:string,region:PanelTest,intervals:number,pairs:number,candidates:number,
    triangles:number,splits:number,bound:number,closest:string,from:number,to:number,unresolved:number}>()
  let samples=0,drawings=0,minProbeGap=Infinity,worstReach=0,worstWrist=0,keyError=0,keyPads=0
  const armReviews:{from:number,to:number,estimate:number,clear:boolean,bound:number,segments:number,triangles:number,splits:number}[]=[]
  let wallSweeps=0,castSweeps=0,headTriangles=0,bootVertices=0,marks=0,furthestSlip=0
  let assemblyPairs=0,nearPairs=0,barrierChecks=0,featherSegments=0,largestYield=0
  let minRim=Infinity,low=Infinity,clearance=Infinity
  const finite=(x:number)=>Number.isFinite(x)?x:null
  let crossings=0,sweptPairs=0,minimumSweep=Infinity,intervals=0
  for(const [id,a,b] of shots){
    if(!involves(id)||b<first||a>last)continue
    let previous:Trace[]|undefined,priorArms:ArmPose[]=[],priorPanels:PanelSnapshot=[]
    let time=0
    for(const t of sweep(Math.max(first,a),Math.min(last,b),steps)){
      const f=frameAt(t,edit),pair=actors(f)
      const current:Trace[]=[],arms:ArmPose[]=[],panels:PanelSnapshot=[]
      const q=contacts(f,pair,true,(p,s,lower)=>{
        arms.push({segments:s.arms,world:p.m.place.world})
        if(tests.length)panels.push(...motionPanels(s,p.m.place.world,tests))
        current.push(trace(p.actor,p.key,p.m.place.world,{center:s.center,feet:p.actor.stance.feet,lower}))
      })
      const {people,between,pip}=q.environment!
      for(const person of people){
        headTriangles+=person.headTriangles
        bootVertices+=person.solePoints
        assemblyPairs+=person.pairs
        nearPairs+=person.narrow
        barrierChecks+=person.checks
        largestYield=Math.max(largestYield,person.collarDrop)
        low=Math.min(low,person.lowest??Infinity)
        clearance=Math.min(clearance,person.airGap??Infinity)
        minRim=Math.min(minRim,person.rimBound??Infinity)
        marks+=person.support.length
        for(const mark of person.support)furthestSlip=Math.max(furthestSlip,mark.slip)
      }
      assemblyPairs+=between.pairs
      nearPairs+=between.narrow
      featherSegments+=pip.segments
      if(previous){
        intervals++
        const paired=castTransit(previous[0]!,current[0]!,previous[1]!,current[1]!,[priorArms[0]!,arms[0]!,priorArms[1]!,arms[1]!])
        if(paired.detailCheck){
          const {ok,bound,segments,triangles,splits}=paired.detailCheck
          armReviews.push({from:time,to:t,estimate:paired.armGap,clear:ok,bound,segments,triangles,splits})
        }
        castSweeps+=paired.pairs
        minimumSweep=Math.min(minimumSweep,paired.min)
        if(!paired.ok)faults.push({t:time+(t-time)*paired.at,why:['paired sweep '+paired.pair]})
        const {walls}=setAt(f)
        if(tests.length)for(const item of panelTransit(priorPanels,panels,walls)){
          const {region,actor,bound,closest,unresolved}=item
          const key=actor+' '+region
          const tally=panelChecks.get(key)??{actor,region,intervals:0,pairs:0,candidates:0,triangles:0,
            splits:0,unresolved:0,bound,closest,from:time,to:t}
          tally.intervals++
          for(const k of ['pairs','candidates','triangles','splits'] as const)tally[k]+=item[k]
          if(bound<tally.bound)Object.assign(tally,{bound,closest,from:time,to:t})
          if(unresolved.length){
            tally.unresolved+=unresolved.length
            faults.push({t:time,why:unresolved.map(label=>key+' unresolved through '+t+' on '+label)})
          }
          panelChecks.set(key,tally)
        }
        for(const [i,from] of previous.entries()){
          const stage=wallTransit(from,current[i]!,walls)
          wallSweeps+=stage.pairs
          if(!stage.ok)faults.push({t,why:stage.risks.map(h=>(i?'ama':'oru')+' sweep '+h.part+' / '+h.wall)})
          const hit=transit(from,current[i]!)
          sweptPairs+=hit.pairs
          minimumSweep=Math.min(minimumSweep,hit.min)
          if(!hit.ok)faults.push({t:time+(t-time)*hit.at,why:[(i?'ama':'oru')+' sweep '+hit.pair]})
        }
      }
      previous=current
      priorArms=arms
      priorPanels=panels
      time=t
      if(!q.ok)faults.push({t,why:q.problems})
      const reach=[pair.o,pair.a].flatMap(p=>[p.actor.left.report,p.actor.right.report])
      const gap=Math.min(...q.arms.map(k=>k.after))
      const key=Math.max(...q.key.map(k=>Math.max(k.gap,k.slip)))
      const error=Math.max(...reach.map(r=>r.error)),wrist=Math.max(...reach.map(r=>r.wristAngle))
      worstReach=Math.max(worstReach,error)
      worstWrist=Math.max(worstWrist,wrist)
      minProbeGap=Math.min(minProbeGap,gap)
      keyError=Math.max(keyError,key)
      crossings+=q.crossings!.length
      keyPads+=q.key.length
      samples++
      if(Number.isInteger(t))drawings++
      onSample?.({t,shot:id,ok:q.ok,gap,key,error,wrist,crossings:q.crossings!,environment:q.environment!})
    }
  }
  for(const test of tests)if(![...panelChecks.values()].some(record=>record.region===test))
    throw Error('No '+test+' interval in the selected shots. Include two poses within one shot.')
  return {ok:!faults.length,first,last,steps,drawings,samples,crossings,minProbeGap:samples?minProbeGap:null,
    worstReach,worstWrist,keyPads,keyError,intervals,sweptPairs,minimumSweep:intervals?minimumSweep:null,
    stage:{assemblyPairs,nearPairs,headTriangles,largestYield,bootVertices,marks,furthestSlip,
      lowest:finite(low),airGap:finite(clearance),rimBound:finite(minRim),barrierChecks,featherSegments,castSweeps,wallSweeps,armReviews,
      ...(tests.length?{panelChecks:[...panelChecks.values()]}:{})},
    faults}
}
type Sample={t:number,shot:string,ok:boolean,gap:number,key:number,error:number,wrist:number,
  crossings:NonNullable<ReturnType<typeof contacts>['crossings']>,
  environment:NonNullable<ReturnType<typeof contacts>['environment']>}
