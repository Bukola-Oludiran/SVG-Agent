/** One report for chase, transfer and recovery. All material points
 * are tested before projection, including the hidden side of a grip. */
import {type V,dist} from '../space'
import {type WorkingPose} from '../winding/reach'
import {type Position} from '../winding/grip'
import {type Character,articulate} from '../handoff/hand'
import {gap,onShaft,receiving} from '../handoff/grip'
import {clockKey,trailingStuds} from '../handoff/key'
import {collider,distanceTo} from '../handoff/collisions'
import {type Placement} from '../travel/course'
import {type Portrait} from '../contact/head'
import {type Garments,checkPanels,betweenActors} from '../contact/panels'
import {assembly,checkDress,partners,placeSolid,touching,type Hit,type Assembly} from '../contact/solids'
import {footing,type PrintMark,type SetParts} from '../contact/scenery'
import {violation} from '../contact/rules'
import {workingHands} from '../winding/print'
import {costume} from '../winding/tailor'
import {type Support,holds,pointAt} from './actions'
import type {meet} from './touch'

export type Performer={actor:WorkingPose,portrait:Portrait,place:Placement,dress:Garments,prints?:PrintMark[]}
type Target={name:string,center:V}
const rings=new Map<string,Target>(Object.entries(trailingStuds(clockKey())))
function shaftMarks(who:Character){
  const h=articulate(who,onShaft(who))
  return new Map<string,Target>(receiving.map(part=>[part,{name:'barrel',center:gap(h,part).point}]))
}
const shaft={sena:shaftMarks('sena'),oru:shaftMarks('oru'),ama:shaftMarks('ama')}
export type PropState={key:Position,load:Support}
export type InspectOptions={set?:SetParts,prop?:PropState,exact?:boolean,touch?:ReturnType<typeof meet>,
  capture?:(q:Assembly,p:Performer)=>void}
type Sections=ReturnType<typeof workingHands>['sections']

/** Three independent checks. Contact still lies on the finger, on the
 * metal and on the designated mark. Never infer slip from gap alone. */
export function measure(p:Performer,hand:Sections,main:Performer,metal:Sections,prop:PropState){
  const {load,key}=prop,who=p.actor.job.actor
  const q=load.incoming.actor===who?load.incoming:load.outgoing
  const targets=q.grip==='bow'?rings:shaft[who]
  const seat=p.actor.grip[q.side],failures:string[]=[]
  if(q.actor!==who||Math.abs(seat.load-q.load)>1e-9||seat.actor!==who||
     p.actor.grip[q.side==='left'?'right':'left'].load!==0)failures.push(who+' load')
  const expected:readonly string[]=holds[q.grip].parts
  if(q.load>0&&(!expected.every(part=>seat.contacts.some(c=>c.part===part))||seat.contacts.length!==expected.length))
    failures.push(who+' lost a supporting pad')
  const contacts=seat.contacts.map(c=>{
    const target=targets.get(c.part)
    if(!target)throw Error('Invalid contact part')
    const point=p.actor.grip.at(c.point),world=p.place.world(point)
    const skin=hand[q.side].find(s=>s.name===c.part)!
    const edge=metal.key.find(s=>s.name===target.name)!
    const gap=Math.max(distanceTo(point,collider(skin)),distanceTo(main.place.local(world),collider(edge)))
    const slip=dist(world,pointAt(key)(target.center))
    const pressure=c.load
    const why=violation(q.load>0?{kind:'support',gap,slip,load:pressure}:{kind:'touch',gap})
    if(why)failures.push(who+' '+c.part+' '+why)
    return {actor:who,part:c.part,grip:q.grip,point:world,gap,slip,pressure,weight:q.load}
  })
  return {contacts,failures}
}
function make(p:Performer,key:boolean,shaft:Character){
  return workingHands(p.actor,0,key,true,shaft).sections
}
export function inspectPair(a:Performer,b:Performer,opt:InspectOptions={}){
  const {prop,set,exact=true}=opt
  const hits:Hit[]=[],faults:string[]=[]
  const shaft=prop?(prop.load.outgoing.grip==='shaft'?prop.load.outgoing.actor:prop.load.incoming.actor):'ama'
  const first=make(a,!!prop,shaft),second=make(b,false,shaft)
  const contacts=prop?[measure(a,first,a,first,prop),measure(b,second,a,first,prop)].flatMap(s=>{
    faults.push(...s.failures)
    return s.contacts
  }):[]
  const touch=opt.touch&&[opt.touch.first,opt.touch.second].map(contact=>{
    const p=contact.actor===a.actor.job.actor?a:b
    const parts=p===a?first:second
    const tip=parts[contact.side].find(s=>s.name===contact.part)
    if(!tip||p.actor.job.actor!==contact.actor)throw Error('Missing touch surface')
    const gap=distanceTo(p.place.local(contact.point),collider(tip))
    if(violation({kind:'touch',gap}))faults.push(contact.actor+' lost touch')
    return {actor:contact.actor,part:contact.part,point:contact.point,gap}
  })
  if(opt.touch&&dist(opt.touch.first.point,opt.touch.second.point)>1e-7)faults.push('Touch marks disagree')
  if(prop&&Math.abs(prop.load.incoming.load+prop.load.outgoing.load-1)>1e-9)faults.push('Unbalanced load')
  const arms=[a,b].flatMap(p=>([p.actor.left,p.actor.right]).map(({report:q})=>{
    if(!(q.wristAngle<42&&q.error<1e-7))faults.push(q.actor+' '+q.side+' reach or wrist')
    return {actor:q.actor,side:q.side,wrist:q.wristAngle,error:q.error}
  }))
  function clothing(p:Performer,sections:Sections){
    const {actor,dress,place,portrait,prints}=p
    const lower=costume(actor.v,dress.feet,dress.flutter,dress.stream)
    const q=assembly(actor.v,portrait,lower,sections)
    const panels=checkPanels(actor,dress,sections.key.length>0,sections,{top:q.top,lower})
    const test=checkDress(q)
    hits.push(...test.hits,...panels.map(r=>({actor:q.actor,...r})))
    opt.capture?.(q,p)
    let ground
    if(set&&prints){
      const {hits:crossings,faults:miss,...report}=footing(q.actor,q.all,place,dress.feet,prints,set)
      hits.push(...crossings)
      faults.push(...miss.map(msg=>q.actor+' '+msg))
      ground=report
    }
    return {q,summary:{actor:q.actor,pairs:test.pairs,narrow:test.narrow,ground}}
  }
  function geometry(){
    const x=clothing(a,first),y=clothing(b,second)
    const {hits:crossings,...between}=partners(x.q,y.q,a.place,b.place)
    const shared=betweenActors(first,a.place.world,second,b.place.world)
    hits.push(...crossings,...shared.map(h=>({...h,actor:x.q.actor,space:'world' as const})))
    // The prop has one mesh. Include the second torso and both pairs
    // of trousers, even if the prop has changed hands.
    for(const key of x.q.arms)if(key.tag==='key'){
      const moved=placeSolid(key,p=>b.place.local(a.place.world(p)))
      for(const s of y.q.all)if(s.tag==='body'||s.tag==='leg'||s.tag==='belt'){
        const hit=touching(moved,s)
        if(hit)hits.push({actor:y.q.actor,side:'key',...hit})
      }
    }
    return {people:[x.summary,y.summary],between}
  }
  const detail=exact?geometry():undefined
  const unchecked=[...(!prop?['prop']:[]),...(!exact?['surfaces']:[]),
    ...(!exact||!set||!a.prints||!b.prints?['scenery','feet']:[])]
  return {ok:hits.length===0&&!faults.length,unchecked,arms,contacts,touch,faults,hits,detail}
}
