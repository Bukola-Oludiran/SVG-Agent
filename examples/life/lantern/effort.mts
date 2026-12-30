/** Test contact at the simulation clock during the drop and both
 * recoveries. Keep measurements in the deck frame. A signed support
 * acceleration is a posing cue, not a measurement of human strength. */
import {pathToFileURL} from 'node:url'
import {type V,dist,distance2,turn,Y,Z,add,rad,range} from '../../../src/construction/space.ts'
import {block,touching} from '../../../src/construction/contact/solids.ts'
import {balanceOnDeck,weightLine} from '../../../src/construction/lantern/balance.ts'
import {sole} from '../../../src/construction/winding/step.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {type Load,braking,kilos,head,lantern,free} from './motion.mts'
import {contact,range as timing,study,escape} from './shots.mts'
import {act,type Frame} from './score.mts'
import {angle} from './camera.mts'
import {stirrup,volume} from './brass.mts'
import {pads} from './check.mts'

// This illustrative mass makes the full lantern one fifth of the
// actor's mass. It only affects the drawing diagnostic.
export const bodyKg=kilos.heavy*5
export function stations(f:Frame){
  const {t,oru:p,lamp:l}=f
  const v=p.place.world,a=p.actor
  const pelvis=v(a.job.pose.points.base!),chest=v(a.job.pose.points.chest!)
  const wrist=v(a.left.seat.wrist),opposite=v(a.right.seat.wrist)
  const arm=a.left.chain,shoulder=v(arm.a),elbow=v(arm.b)
  const M=p.marks
  const ratio=t<contact?0:l.kg/bodyKg
  const support=balanceOnDeck(l.deck,a,M.feet,v,l.center,ratio)
  const level=(s:'left'|'right')=>{
    const m=M[s]
    return {heel:m.heel,toe:m.toe,yaw:p.place.yaw+m.foot.yaw,state:m.foot.ground,plant:m.print.i}
  }
  const lean=Math.atan2(chest[0]-pelvis[0],chest[1]-pelvis[1])/rad
  const height=chest[1]-pelvis[1]
  const reach=Math.hypot(opposite[0]-chest[0],opposite[2]-chest[2])
  const spin=Math.hypot(...l.spin)
  return {t,ratio,support,grip:l.bar.center,globe:l.center,pelvis,wrist,elbow,shoulder,chest,opposite,
    reach,torso:Math.acos(Math.min(1,height/dist(chest,pelvis)))/rad,lean,spin,angle:l.lean,
    left:level('left'),right:level('right')}
}
type Readout=ReturnType<typeof stations>
export function performance(load:Load){
  const list=range(study.last-study.first+1,i=>stations(act(i+study.first,load)))
  const hull=list[0]!.support.hull
  const readings=list.map(q=>{
    const r=weightLine(lantern(q.t,load).deck,q.support.body,q.globe,q.ratio,hull)
    return {...q,initial:r.margin}
  })
  const after=list.filter(q=>q.t>=contact&&q.t<=contact+25)
  const first=after[0]!
  function fall(k:'grip'|'wrist'|'elbow'|'shoulder'|'pelvis'){
    const low=after.reduce((a,b)=>a[k][1]<b[k][1]?a:b)
    const when=after.find(q=>first[k][1]-q[k][1]>.05)?.t
    return {when,low:low.t,metres:head*(first[k][1]-low[k][1])}
  }
  function track(s:'left'|'right'){
    const initial=list[0]![s],final=list.at(-1)![s]
    const events=list.slice(1).flatMap((v,i)=>v[s].state!==list[i]![s].state?[{frame:v.t,state:v[s].state}]:[])
    return {events,prints:final.plant,metres:dist(final.heel,initial.heel)*head}
  }
  const stop=braking(load),speed=-lantern(contact,load).velocity[1]*head
  const peak=(f:(r:Readout)=>number)=>Math.max(...list.filter(q=>q.t>=contact).map(f))
  return {load,kg:kilos[load],bodyKg,head,halfWidth:sole.width,metresPerSecond:speed,duration:stop.time/timing.fps,travel:stop.drop*head,
    wrist:fall('wrist'),grip:fall('grip'),shoulder:fall('shoulder'),elbow:fall('elbow'),hips:fall('pelvis'),
    counterReach:peak(v=>v.reach)*head,torsoDegrees:peak(v=>v.torso),lampDegrees:peak(v=>v.angle),
    left:track('left'),right:track('right'),list:readings}
}
/** A supplementary check on the actual wrist, left sleeve, outside of
 * the shell and metal. Check each shoe pivot independently in both plates. */
export function sample(load:Load,first=free-4,last=contact+27,substeps=8){
  if(![first,last,substeps].every(Number.isInteger)||substeps<1||substeps>32||first<91||last>1230||last<first||
      load==='light'&&(first<study.first||last>study.last))throw Error('Select a deck interval and whole substeps')
  const errors:{t:number,reason:string}[]=[]
  const max={gap:0,slip:0,drift:0,camera:0,metal:0}
  let contacts=0,samples=0,tests=0
  const firstPad:Record<string,number>={}
  for(let i=0;i<=(last-first)*substeps;i++){
    const t=first+i/substeps
    const fail=(reason:string)=>errors.push({t,reason})
    const f=act(t,load),p=f.oru,l=f.lamp,q=pads(f)
    samples++
    for(const reason of q.errors)fail(reason)
    for(const c of q.received){
      firstPad[c.part]??=t
      contacts++
      max.gap=Math.max(max.gap,Math.abs(c.clearance))
      max.slip=Math.max(max.slip,c.slip)
    }
    const sleeve=workingHands(p.actor,0,false,true).sections.left.map(s=>block(s.name,'arm',s,'left'))
    for(const s of [...stirrup(p,l).surfaces,volume(p,l)]){
      const piece=block(s.name,'key',s)
      for(const a of sleeve){
        tests++
        const hit=touching(piece,a)
        if(hit)fail(s.name+' through '+a.id)
      }
    }
    const lens=(['aisle','wing'] as const).map(a=>{
      const c=angle(t,a),plate=c.plate(p.place,p.place.local(l.bar.center))
      return {c,view:(x:V)=>plate.project(p.place.local(x))}
    })
    let planted=false
    for(const side of ['left','right'] as const){
      const m=p.marks[side]
      if(m.foot.ground==='air')continue
      planted=true
      for(const part of ['heel','toe'] as const){
        if(!['flat',part].includes(m.foot.ground))continue
        const x=add(m.print.pad,turn(Z,Y,m.print.yaw),sole[part])
        max.drift=Math.max(max.drift,dist(l.deck.world(m[part]),l.deck.world(x)))
        for(const {c,view} of lens)max.camera=Math.max(max.camera,distance2(c.screen(x),view(m[part])))
      }
    }
    if(!planted)fail('No support')
    for(const {c,view} of lens)max.metal=Math.max(max.metal,distance2(c.screen(l.bar.center),view(l.bar.center)))
  }
  const ok=errors.length===0&&Math.max(max.camera,max.metal)<.0001&&max.drift<1e-7&&max.gap<2e-6&&max.slip<1e-5
  return {ok,load,first,last,substeps,samples,contacts,tests,max,firstPad,errors}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const tests=[sample('heavy'),sample('light'),sample('heavy',574,603,4),
    sample('heavy',943,966,4),sample('heavy',escape-9,escape+18,4)]
  const ok=tests.every(v=>v.ok)
  console.log(JSON.stringify({ok,tests,motion:[performance('heavy'),performance('light')]}))
  if(!ok)process.exitCode=1
}
