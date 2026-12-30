import {single} from '../station/inspect.mts'
import {clearPath} from '../../../src/construction/contact/clear-path.ts'
import {motionPanels,panelTransit,type Panels} from '../../../src/construction/contact/motion.ts'
import {sleeves} from '../../../src/construction/performance/motion.ts'
import {type Solid,placeSolid,block,touching,coreHit} from '../../../src/construction/contact/solids.ts'
import {guard} from './pendant.mts'
import type {Swing} from './swing.mts'

export function clearance({sena,lamp,steady}:Swing){
  const {q,hits,notes,arms,ground}=single(sena)
  const errors=[...notes,...hits.map(h=>h.part+' against '+h.object)]
  const cage=block('signal','key',guard(lamp))
  if(!steady){
    for(const s of q.all)if(touching(s,cage))errors.push('signal against '+s.id)
    if(coreHit(cage,q.center,.245))errors.push('signal inside head')
  }
  const sweeps=paths({sena,q,cage:steady?undefined:cage})
  return {errors,arms,ground,...sweeps}
}

type Pose=ReturnType<typeof clearance>
type Parts={sena:Swing['sena'],q:ReturnType<typeof single>['q'],cage?:Solid}

function paths({sena,q,cage}:Parts){
  const {world}=sena.place,actor=sena.who
  const {self,left,right,cloth}=sleeves(q,sena)
  const hands=[...left,...right]
  const head=placeSolid(q.head,world)
  const panels:Panels<string>[]=[
    ...motionPanels(q,world,['boots','hem','sash','skirt','collar']),
    {actor,region:'sleeves',left:hands,right:self},
    {actor,region:'both arms',left,right}
  ]
  if(cage){
    const lamp=placeSolid(cage,world)
    panels.push({actor,region:'signal',left:[lamp],right:[...hands,...cloth]})
    hands.push(lamp)
  }
  return {head,approaches:hands,panels}
}

export function transit(a:Pose,b:Pose){
  const swept=panelTransit(a.panels,b.panels,[])
  const errors=swept.flatMap(s=>s.unresolved.map(k=>s.region+' '+k))
  let bound=Infinity
  for(const [i,part] of a.approaches.entries()){
    const end=b.approaches[i]
    if(!end||part.id!==end.id)throw Error('Check the moving parts at the cut')
    const gap=clearPath([part,end],[a.head,b.head])
    if(!gap)errors.push(part.id+' may cross the head')
    bound=Math.min(bound,gap)
  }
  return {errors,bound,pairs:a.approaches.length+swept.reduce((n,s)=>n+s.pairs,0),
    triangles:swept.reduce((n,s)=>n+s.triangles,0)}
}
