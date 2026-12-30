/** Compare the flying visitor, the carried key and both bearing edges of
 * each sole with the surfaces that support them. All lengths in heads. */
import {type V,add,dist,turn,Y,Z} from '../../../src/construction/space.ts'
import {sole} from '../../../src/construction/winding/step.ts'
import type {WorkingPose} from '../../../src/construction/winding/reach.ts'
import {inspectEyes,facialPose,type Beat} from '../../../src/construction/response/acting.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {collider,distanceTo} from '../../../src/construction/handoff/collisions.ts'
import {clockKey,trailingStuds} from '../../../src/construction/handoff/key.ts'
import {lift} from './timeline.mts'
import {plateAt,tiles} from './paving.mts'
import type {Action,Player,Race} from './score.mts'

const studs=new Map(Object.entries(trailingStuds(clockKey())))
const eps=1e-7

/** Check both ends on the flat. The unconstrained end of a rocking
 * boot must rise, leaving a single fixed edge in contact. */
export function bearing(s:Race,p:Player){
  const {m,plate}=p
  const {last,feet,place}=m
  const tile=tiles.find(q=>q.start<=last.s&&q.end>last.s)
  if(!tile)throw Error('The course left the paving')
  const {b}=plateAt(tile,m.t)
  const foot=feet[last.side]
  const edges=foot.ground==='air'?[]:foot.ground==='flat'?['toe','heel'] as const:[foot.ground]
  return edges.map(key=>{
    const end=key as 'heel'|'toe'
    const local=foot[end],point=place.world(local)
    const anchor=add(last.pad,turn(Z,Y,last.yaw),sole[end])
    const [u,v]=s.frame.camera.screen(anchor),[x,y]=plate.project(local)
    return {end,point,tile:tile.i,print:last.i,
      gap:Math.abs(point[1]-b),slip:dist(point,anchor),pixels:Math.hypot(x-u,y-v),
      visible:u>=0&&v>=0&&u<1920&&v<1080}
  })
}

export function inspect(s:Action){
  const {t,frame}=s
  const a=s.kind==='glove'?s.s.a:s.a.actor
  const problems:string[]=[]
  function check(ok:boolean,k:string){if(!ok)problems.push(k)}
  const soles=(()=>{
    if(s.kind!=='glove')return []
    const {o,q}=s.s
    const palm=workingHands(o,0,false,true).surfaces.filter(s=>s.name==='palm').at(-1)!
    const glove=collider(palm)
    check(dist(add(o.grip.right.force,Y,o.grip.bearing),Y)<eps,'glove load')
    return q.toes.map((p,i)=>({gap:distanceTo(p,glove),slip:dist(p,o.pads[i]!)}))
  })()
  check(soles.every(q=>t<=lift?Math.max(q.gap,q.slip)<eps:q.gap>eps),'glove release')
  const objects=workingHands(a,0,true,true).surfaces
  const hand=a.grip.right
  const key=hand.contacts.map(c=>{
    const point=a.grip.at(c.point)
    const edge=studs.get(c.part)!
    const fingertip=objects.filter(s=>s.name===c.part).at(-1)!
    const metal=objects.find(s=>s.name===edge.name)!
    const gap=Math.max(distanceTo(point,collider(fingertip)),distanceTo(point,collider(metal)))
    return {part:c.part,point,gap,slip:dist(point,a.grip.at(edge.center)),pressure:c.load}
  })
  check(key.length===3&&key.every(p=>p.gap<eps&&p.slip<eps&&p.pressure>0),'Ama • key')
  const person=(actor:WorkingPose,beat:Beat,p?:Player)=>{
    const id=actor.v.job.actor
    const arms=[actor.left.report,actor.right.report]
    const eyes=inspectEyes(actor.v,beat)
    const legs=(['left','right'] as const).map(side=>{
      const leg=actor.v.limb(side,'Leg')
      const foot=p?.m.feet[side]
      const ankle=foot?.ankle??(s.kind==='glove'?s.s[id==='oru'?'o':'a'].stance.feet[side].ankle:leg.c)
      return Math.max(leg.chain.residual,dist(leg.c,ankle))
    })
    const reach=Math.max(...legs,...arms.map(r=>r.error))
    const wrist=Math.max(...arms.map(r=>r.wristAngle))
    check(reach<eps,id+' reach')
    check(wrist<42,id+' wrist')
    check(eyes.every(p=>Number.isFinite(p.ahead)&&p.error<eps),id+' eyes')
    const loads=p&&s.kind==='race'?bearing(s,p):[]
    if(p){
      const m=p.m,f=m.feet[m.last.side]
      check(m.feet[m.other.side].ground==='air'&&(m.t<=m.last.release?loads.length>0:loads.length===0),id+' support')
      check(loads.every(q=>q.gap<eps&&q.slip<eps&&q.pixels<.001),id+' pivot')
      check(f.ground==='air'||Math.min(f.heel[1],f.toe[1])+m.place.p[1]>=m.last.h-eps,id+' roll')
    }
    const {smile,mouth,blink}=facialPose(beat)
    return {id,reach,wrist,eyes,look:beat.focus,smile,mouth,blink,loads}
  }
  const oru=s.kind==='glove'?person(s.s.o,s.s.oBeat):person(s.o.actor,s.o.faceBeat,s.o)
  const ama=s.kind==='glove'?person(s.s.a,s.s.aBeat):person(s.a.actor,s.a.faceBeat,s.a)
  return {t,cut:frame.id,ok:!problems.length,problems,oru,ama,soles,key}
}
/** These points must stay fixed when the lens is moved. */
export function landmarks(s:Race):V[]{
  return [s.bird.eye,s.bird.point.world(s.bird.q.beak),
    ...[s.o,s.a].flatMap(({actor:a,m,focus})=>[focus,a.v.get('head'),a.v.head.x,a.v.head.y,a.v.head.z,
      m.feet.left.toe,m.feet.left.heel,m.feet.right.toe,m.feet.right.heel,
      a.right.report.wrist,a.left.report.wrist,a.right.report.shoulder,a.left.report.shoulder,
      ...a.grip.right.hand.digits.flatMap(d=>d.joints.map(q=>a.grip.at(q)))].map(m.place.world))]
}
