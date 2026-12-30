/** Compare the moving cast against the same set on both sides of the cut. */
import {motionPanels,panelTests,panelTransit,type Panels} from '../../../src/construction/contact/motion.ts'
import {sleeves} from '../../../src/construction/performance/motion.ts'
import {clearPath} from '../../../src/construction/contact/clear-path.ts'
import {placeSolid,touching,type Solid} from '../../../src/construction/contact/solids.ts'
import {dist,type V} from '../../../src/construction/space.ts'
import {inspect,stage} from '../lantern/check.mts'
import {listen,type Reply} from './ama.mts'
import {deck,type Deck} from './oru.mts'
import {grip} from './contact.mts'
import {exposure,type Page,type Take} from './score.mts'

type Sweep=Panels<string>
type Path={panels:Sweep[],errors:unknown[],slip:number,wrist:number,hand:number,hits:number,
  gap?:number,skin?:number,head?:Solid,approach?:Solid[],marks:[string,V][]}
function answer(f:Reply):Path{
  const {ama}=f,{place}=ama
  const {data,contacts,errors,gap,skin}=grip(f)
  const {q,arms,ground}=data
  const panels:Sweep[]=motionPanels(q,place.world,panelTests)
  const {name:actor,left,right,self,key}=sleeves(q,ama)
  const approach=[...left,...right,...key]
  panels.push({actor,region:'coat',left:approach,right:self},{actor,region:'hands',left,right},
    {actor,region:'free hand',left,right:key})
  const head=placeSolid(q.head,place.world)
  const marks=ground.support.map(k=>[actor+k.side+k.part,k.at] as [string,V])
  return {panels,head,approach,errors,gap,skin,marks,hits:Number(Math.abs(gap)<1e-7),
    wrist:Math.max(...arms.map(a=>a.wristAngle)),slip:Math.max(0,...contacts.map(c=>c.slip)),hand:contacts.length}
}

function lantern(f:Deck):Path{
  const s=inspect(f,stage,{firstTouch:1,partner:false,cameras:[f.camera]})
  const marks=s.contactRows.map(r=>[r.who+r.side+r.mark,r.where] as [string,V])
  const slip=Math.max(s.slip,...s.hand.received.map(r=>r.slip))
  return {errors:s.errors,panels:s.sweeps,hand:s.hand.received.length,marks,slip,wrist:s.maxWrist,hits:0}
}

function pair(a:Path,b:Path):Path{
  const all=(p:Path)=>p.panels.find(r=>r.region==='walls')!.left
  const left=all(a)
  const right=all(b).concat(b.panels.find(r=>r.region==='lantern')!.left)
  const errors=[...a.errors,...b.errors]
  for(const x of left){
    for(const y of right)if(touching(x,y))errors.push(x.id+' against '+y.id)
  }
  const panels=[...a.panels,...b.panels,{actor:'both',region:'passengers',left,right}]
  return {...a,panels,errors,wrist:Math.max(a.wrist,b.wrist),hand:a.hand+b.hand,
    marks:a.marks.concat(b.marks),slip:Math.max(a.slip,b.slip)}
}

function sample(page:Page){
  const {t,part}=page
  if(['listen','knock','ripple'].includes(part))return answer(listen(page))
  if(part==='shade')return lantern(deck(t))
  if(part==='look'||part==='release')return pair(answer(listen(page)),lantern(deck(t)))
}

export function probe(page:Page){
  const p=sample(page)
  if(!p)return {ok:true,scope:'exterior',errors:[]}
  const {errors,slip,wrist,hand,gap,skin}=p
  return {ok:!errors.length,scope:'performance',slip,wrist,hand,gap,skin,errors}
}

function trace(a:Path,b:Path){
  const swept=panelTransit(a.panels,b.panels,stage.walls)
  const errors=swept.flatMap(q=>q.unresolved.map(s=>q.region+' '+s))
  const pairs=swept.reduce((n,q)=>n+q.pairs,0)
  const triangles=swept.reduce((n,q)=>n+q.triangles,0)
  for(const [i,s] of a.approach?.entries()??[]){
    const end=b.approach?.[i]
    if(!end||s.id!==end.id)throw Error('Lost a hand surface')
    if(!clearPath([s,end],[a.head!,b.head!]))errors.push(s.id+' against the head')
  }
  return {errors,pairs,triangles}
}

function start(first:number,last:number){
  if(last<first)throw Error('Use an ordered range')
  return {first,last,poses:0,adjacent:0,pairs:0,triangles:0,contacts:0,hand:0,slip:0,wrist:0,drift:0,
    errors:[] as {t:number,issue:unknown}[]}
}
type Review=ReturnType<typeof start>
function movement(log:Review,t:number,result:ReturnType<typeof trace>){
  log.adjacent++
  log.pairs+=result.pairs
  log.triangles+=result.triangles
  for(const issue of result.errors)log.errors.push({t,issue})
}
function record(log:Review,t:number,p:Path){
  log.poses++
  for(const issue of p.errors)log.errors.push({t,issue})
  log.slip=Math.max(log.slip,p.slip)
  log.wrist=Math.max(log.wrist,p.wrist)
  log.hand+=p.hand
  log.contacts+=p.hits
}
function feet(marks:Map<string,V>,p:Path){
  let travel=0
  for(const [k,v] of p.marks){
    travel=Math.max(travel,dist(marks.get(k)??v,v))
    if(!marks.has(k))marks.set(k,v)
  }
  return travel
}

export function audit(first:number,last:number,take:Take){
  exposure(first,take)
  exposure(last,take)
  const log=start(first,last)
  const marks=new Map<string,V>()
  let prior:Path|undefined
  for(let t=first;t<=last;t++){
    const now=sample(exposure(t,take))
    const previous=prior
    prior=now
    if(!now)continue
    record(log,t,now)
    const delta=feet(marks,now)
    if(delta>1e-7)log.errors.push({t,issue:'Drifting sole'})
    log.drift=Math.max(log.drift,delta)
    if(previous)movement(log,t,trace(previous,now))
  }
  return {...log,ok:!log.errors.length}
}
