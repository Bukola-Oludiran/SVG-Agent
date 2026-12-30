/** Inspect posed construction without a camera. There are no hidden
 * exceptions for a cropped arm or a hand behind another cel. */
import {dist} from '../../../src/construction/space.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {collider,distanceTo} from '../../../src/construction/handoff/collisions.ts'
import {clockKey,trailingStuds} from '../../../src/construction/handoff/key.ts'
import {checkPanels,betweenActors} from '../../../src/construction/contact/panels.ts'
import {violation} from '../../../src/construction/contact/rules.ts'
import type {Player,Pair} from './acting.mts'
import type {Frame} from './timeline.mts'
import {costume} from '../../../src/construction/winding/tailor.ts'
import {assembly,checkDress,partners,type Hit,type Assembly} from '../../../src/construction/contact/solids.ts'
import {footing} from '../../../src/construction/contact/scenery.ts'
import {garments} from './ink.mts'
import {guide,guideCheck} from './wing-clearance.mts'
import {setAt} from './ground.mts'

const studs=new Map(Object.entries(trailingStuds(clockKey())))
type Sections=ReturnType<typeof workingHands>['sections']
function keyFit(ama:Player,parts:Sections){
  const a=ama.actor
  const hand=a.grip.right
  const key=hand.contacts.map(c=>{
    const point=a.grip.at(c.point)
    const edge=studs.get(c.part)!
    const fingertip=parts.right.find(s=>s.name===c.part)!
    const metal=parts.key.find(s=>s.name===edge.name)!
    const gap=Math.max(distanceTo(point,collider(fingertip)),distanceTo(point,collider(metal)))
    return {part:c.part,point,gap,slip:dist(point,a.grip.at(edge.center)),pressure:c.load}
  })
  return key
}

type Capture=(p:Player,q:Assembly,lower:ReturnType<typeof costume>)=>void
function clearance(f:Frame,pair:Pair,ama:Sections,capture?:Capture){
  const {o,a}=pair
  const oru=workingHands(o.actor,0,false,true).sections
  const set=setAt(f),crossings:Hit[]=[],faults:string[]=[]
  function player(p:Player,sections:Sections){
    const {actor,portrait,who,m}=p
    const dress=garments(f,p)
    const lower=costume(actor.v,dress.feet,dress.flutter,dress.stream)
    const q=assembly(actor.v,portrait,lower,sections)
    const arm=checkPanels(actor,dress,p.key,sections,{top:q.top,lower})
    const standard=checkDress(q)
    const {hits,faults:miss,...base}=footing(who,q.all,m.place,dress.feet,[m.last,m.other],set)
    crossings.push(...arm.map(h=>({...h,actor:who})),...standard.hits,...hits)
    faults.push(...miss.map(s=>who+' '+s))
    const report={actor:who,headTriangles:q.head.mesh().solid/3,collarDrop:q.drop,
      freePieces:q.clothes.filter(s=>s.tag==='tail'||s.tag==='coat').map(s=>s.id),
      pairs:standard.pairs,narrow:standard.narrow,...base}
    capture?.(p,q,lower)
    return {q,report}
  }
  const first=player(o,oru),second=player(a,ama)
  const {hits,...between}=partners(first.q,second.q,o.m.place,a.m.place)
  crossings.push(...hits,...betweenActors(oru,o.m.place.world,ama,a.m.place.world)
    .map(h=>({...h,actor:o.who,space:'world' as const})))
  const {hits:flight,...pip}=guideCheck(set,guide(f,pair),[o.m.place.world(first.q.center),a.m.place.world(second.q.center)])
  crossings.push(...flight)
  return {crossings,faults,environment:{people:[first.report,second.report],between,pip}}
}

export function contacts(f:Frame,pair:Pair,exact=true,capture?:Capture){
  const problems:string[]=[]
  const ama=workingHands(pair.a.actor,0,true,true).sections
  const key=keyFit(pair.a,ama)
  if(key.length!==3||key.some(c=>violation({kind:'support',gap:c.gap,slip:c.slip,load:c.pressure})))
    problems.push('Key pressure')
  const arms=[pair.o,pair.a].flatMap(p=>(['left','right'] as const).map(side=>{
    const {report}=p.actor[side],q=p.actor.clearance[side]
    const reason=violation({kind:'clear',gap:q.after,margin:.012})
    const name=p.who+' '+side
    if(reason)problems.push(name+' '+q.part+' '+reason)
    if(!(report.error<1e-7&&report.wristAngle<42))problems.push(name+' reach or wrist')
    return {actor:p.who,side,...q}
  }))
  const checked=exact?clearance(f,pair,ama,capture):undefined
  const crossings=checked?.crossings
  if(checked)problems.push(...checked.faults)
  if(crossings)for(const q of crossings)problems.push(q.actor+' '+q.side+' '+q.part+' crosses '+q.object)
  return {ok:problems.length===0,problems,key,arms,crossings,environment:checked?.environment,exact}
}

export function approve(f:Frame,pair:Pair){
  const q=contacts(f,pair)
  if(!q.ok)throw Error('Check frame '+f.t+'. '+q.problems.join(', '))
  return q
}
