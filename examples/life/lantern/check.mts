/** The track and the set are in deck space, then checked through
 * both camera plates and the pitched world frame. The handle is the
 * only piece allowed to touch the working hand. */
import {type V,dist,sub,add,dot,rad,turn,Y,Z,distance2} from '../../../src/construction/space.ts'
import {placement} from '../../../src/construction/travel/course.ts'
import {sole} from '../../../src/construction/winding/step.ts'
import {within} from '../../../src/construction/performance/actions.ts'
import {reverse} from '../../../src/construction/handoff/geometry.ts'
import {articulate} from '../../../src/construction/handoff/hand.ts'
import {unit} from '../../../src/construction/handoff/geometry.ts'
import {cradle,gaps,closed} from '../../../src/construction/lantern/grip.ts'
import {hardware,shell} from '../../../src/construction/lantern/hardware.ts'
import {type Panels,panelTests,panelTransit,motionPanels} from '../../../src/construction/contact/motion.ts'
import {type SetParts} from '../../../src/construction/contact/scenery.ts'
import {partners,block,placeSolid,touching} from '../../../src/construction/contact/solids.ts'
import {sleeves} from '../../../src/construction/performance/motion.ts'
import {betweenActors} from '../../../src/construction/contact/panels.ts'
import {single} from '../station/inspect.mts'
import type {Player} from '../station/company.mts'
import {angle} from './camera.mts'
import {contact,study} from './shots.mts'
import type {Frame} from './score.mts'

export const deckWidth=18,rail=-5.38,lip=4.51
export const stage:SetParts={
  floor:([x,,z])=>({name:'observation deck',top:0,edge:Math.min(deckWidth/2-Math.abs(x),lip-z,z-rail),depth:1}),
  ceiling:0,
  walls:[{kind:'box',name:'brass rail',frame:placement([0,1.67,rail],0),size:[deckWidth,3.34,.172]},
    {kind:'box',name:'front rail',frame:placement([0,1.55,lip],0),size:[deckWidth,3.1,.15]}]
}
// Compare the same six axial stations. Once leather flattens, more
// than one point in each patch can be exactly tangent to the barrel.
const datum={center:[0,0,0] as V,basis:unit}
const stations=gaps(articulate('oru',cradle('oru',datum,1)),datum)
export function pads(f:Frame,firstTouch=contact){
  const {oru:p,lamp:l,t}=f
  const bar=within(l.bar,p.place)
  const seat=p.actor.left.seat
  const actual=gaps(seat.hand,bar)
  const errors:string[]=[]
  const received=seat.contacts.map(k=>{
    const contact=actual.find(g=>g.part===k.part)!
    const q=reverse(bar.basis,sub(k.point,bar.center))
    const slip=Math.abs(stations.find(s=>s.part===k.part)!.x-q[0])
    if(Math.abs(contact.clearance)>2e-6||Math.abs(contact.x)>.376||slip>1e-5)errors.push(k.part+' slipped')
    if(!k.patch||k.load<=0)errors.push(k.part+' pressure')
    return {part:k.part,clearance:contact.clearance,slip,load:k.load}
  })
  if(t>=firstTouch&&Object.entries(closed).some(([name,at])=>
    (l.closing>=at)!==received.some(s=>s.part===name)))errors.push('Finger order')
  if(t<firstTouch&&received.length)errors.push('Premature contact')
  for(const r of actual)if(r.clearance< -1e-7&&Math.abs(r.x)<.42)errors.push('Metal inside '+r.part)
  return {received,errors,min:Math.min(...actual.map(q=>q.clearance))}
}

type Coverage={firstTouch?:number,partner?:boolean,cameras?:ReturnType<typeof angle>[]}
export function inspect(f:Frame,set: SetParts=stage,coverage:Coverage={}){
  const {lamp:l,t}=f
  const errors:unknown[]=[]
  const sweeps:Panels<string>[]=[]
  const hand=pads(f,coverage.firstTouch)
  errors.push(...hand.errors)
  const metal=hardware([],l.atBail).surfaces.map(s=>block(s.name,'key',s))
  const glass=block('glass','key',shell(l.atCage))
  const kit=[...metal,glass]
  if(kit.some(s=>s.lo[1]<=0||s.lo[2]<rail+.086||s.hi[2]>lip-.075))errors.push('Lamp out of bounds')
  let floorError=0,slip=0,pixelError=0,pivotError=0,armError=0,maxWrist=0,slide=0
  const contactRows:{who:string,side:string,mark:string,print:number,where:V}[]=[]
  const cameras=coverage.cameras??[angle(t,'aisle'),angle(t,'wing')]
  function performer(p:Player){
    const {who:actor,place}=p,r=single(p,set)
    errors.push(...r.notes.map(k=>actor+' '+k),...r.hits.map(k=>({...k,actor})))
    const {q,ground}=r
    const arm=sleeves(q,p)
    const both=[...arm.left,...arm.right]
    for(const a of r.arms){
      maxWrist=Math.max(maxWrist,a.wristAngle)
      armError=Math.max(armError,a.error)
    }
    const all=q.all.map(k=>placeSolid(k,place.world))
    for(const item of kit)for(const body of all){
      const hit=touching(item,body)
      if(hit)errors.push({actor,...hit})
    }
    const carrier=actor==='oru'
    // Independent of the contact checks on the leather. Exclude the
    // analytic cylinder from the swept bail (additional pad angles can
    // change topology). Body and free arm still see the whole prop.
    sweeps.push(...motionPanels(q,place.world,panelTests),
      {actor,region:'arms against clothes',left:both,right:arm.self},
      {actor,region:'opposite arm',left:arm.left,right:arm.right},
      {actor,region:'bail and glass',left:kit.slice(1),right:carrier?arm.left:both},
      {actor,region:'lantern',left:kit,right:[...arm.cloth,...carrier?arm.right:both]})
    const plates=cameras.map(c=>c.plate(place,place.local(l.bar.center)))
    for(const s of ground.support){
      const side=s.side as 'left'|'right'
      const print=p.marks[side].print
      const mark=add(print.pad,turn(Z,Y,print.yaw),sole[s.part as 'heel'|'toe'])
      const actual=l.deck.world(s.at),ideal=l.deck.world(mark)
      floorError=Math.max(floorError,Math.abs(dot(sub(actual,l.deck.center),l.deck.basis.y)))
      slip=Math.max(slip,dist(actual,ideal))
      contactRows.push({who:actor,side,mark:s.part,print:s.print,where:s.at})
      for(const [i,c] of cameras.entries())pixelError=Math.max(pixelError,
        distance2(c.screen(mark),plates[i]!.project(place.local(s.at))))
    }
    if(!ground.support.length)errors.push(actor+' lost the deck')
    if(carrier){
      const center=place.local(l.bar.center)
      for(const [i,c] of cameras.entries()){
        pivotError=Math.max(pivotError,distance2(c.screen(l.bar.center),plates[i]!.project(center)))
      }
      const vv=l.deck.vector(sub(l.bar.center,p.eye))
      slide=Math.atan2(dot(vv,l.deck.basis.x),dot(vv,l.deck.basis.z))/rad
    }
    return {arm,r}
  }
  const one=performer(f.oru)
  if(coverage.partner??(f.load==='heavy'&&t>=91&&t<=1230)){
    const other=performer(f.ama)
    const a=one.arm,b=other.arm
    const first=[...a.left,...a.right,...a.cloth],second=[...b.left,...b.right,...b.cloth]
    sweeps.push({actor:'pair',region:'partners',left:first,right:second})
    errors.push(...partners(one.r.q,other.r.q,f.oru.place,f.ama.place).hits,
      ...betweenActors(one.r.hands,f.oru.place.world,other.r.hands,f.ama.place.world))
  }
  if(floorError>1e-7||slip>1e-7||pixelError>1e-4||pivotError>1e-4)errors.push('Drift')
  return {t,errors,sweeps,contactRows,hand,floorError,slip,pixelError,pivotError,armError,maxWrist,slide,
    underGlass:glass.lo[1],bounds:glass,roll:l.deck.turn[2],visible:t>=study.first&&t<=study.last}
}
export type Inspection=ReturnType<typeof inspect>
export function interval(a:Inspection,b:Inspection,set=stage){
  if(!(b.t>a.t&&b.t-a.t<=1))throw Error('Check neighbouring exposures in order')
  const swept=panelTransit(a.sweeps,b.sweeps,set.walls)
  return {swept,errors:swept.filter(s=>s.unresolved.length)}
}
