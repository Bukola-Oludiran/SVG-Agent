import {sweep} from '../../../src/construction/contact/rules.ts'
import {motionPanels,panelTests,panelTransit,type PanelSnapshot} from '../../../src/construction/contact/motion.ts'
import {type V,dist,distance2} from '../../../src/construction/space.ts'
import {armTransit,sleeves,type IntervalEnd} from '../../../src/construction/performance/motion.ts'
import {act,type Frame,type Take} from './score.mts'
import {check,stageAt,iris} from './set.mts'
import {optics} from './camera.mts'

export function registration(f:Frame){
  const views=(['river','tower','close'] as const).map(k=>{
    const {first,last}=optics(f,k)
    const gap=(p:V)=>distance2(first.plate.project(first.p.place.local(p)),last.plate.project(last.p.place.local(p)))
    return {camera:k,pixels:Math.max(0,...(f.t<=f.x.release?[gap(f.bow),gap(f.key.center)]:[]),
      ...f.touch?[gap(f.touch.first.point)]:[])}
  })
  return views
}
export function* audit(edit:Take={},from=1,to=240,subdivisions=2,transit=true){
  let previous:PanelSnapshot|undefined,start=0,prior:IntervalEnd|undefined
  for(const t of sweep(from,to,subdivisions)){
    const f=act(t,edit)
    const panels:PanelSnapshot=[]
    const arms:ReturnType<typeof sleeves>[]=[]
    const report=check(f,{capture:transit?(q,p)=>{
      panels.push(...motionPanels(q,p.place.world,panelTests))
      arms.push(sleeves(q,p))
    }:undefined})
    if(transit&&arms.length!==2)throw Error('Expected both sleeve paths')
    const now:IntervalEnd={pair:[arms[0]!,arms[1]!],touch:f.touch}
    const paths=prior&&armTransit(prior,now)
    const traces=previous&&panelTransit(previous,panels,stageAt(iris(t)<iris(start)?t:start).walls)
    const problems=[...report.faults,...report.hits.map(h=>h.actor+' '+h.side+' '+h.part+' / '+h.object)]
    for(const item of traces??[])for(const label of item.unresolved)
      problems.push(item.actor+' unresolved '+item.region+' / '+label)
    for(const item of paths?.unresolved??[])problems.push('Arm sweep '+item)
    const screens=registration(f)
    if(screens.some(r=>r.pixels>1e-5))problems.push('camera registration')
    if(report.unchecked.length)problems.push('Unchecked '+report.unchecked.join(' '))
    const feet=report.detail!.people.flatMap(a=>a.ground!.support)
    const max=(terms:number[])=>Math.max(0,...terms)
    const reference=f.at([.658,0,0])
    const hands=[f.lead,f.other].map(p=>p.place.world(p.actor.grip.at([.658,0,0])))
    const alignment=max(hands.map(v=>dist(v,reference)))
    if(alignment>1e-7)problems.push('Prop frames disagree')
    const measures={joint:max(report.arms.map(v=>v.error)),wrist:max(report.arms.map(v=>v.wrist)),
      gap:max(report.contacts.map(c=>c.gap)),slip:max(report.contacts.map(c=>c.slip)),tip:max(report.touch?.map(t=>t.gap)??[]),
      planted:max(feet.map(s=>s.slip)),alignment,pixels:max(screens.map(s=>s.pixels))}
    yield {t,from:previous?start:undefined,ok:!problems.length,problems,measures,report,sweep:traces,paths,screens,
      state:f.load.state,share:f.load.share}
    if(transit){previous=panels;prior=now}
    start=t
  }
}
