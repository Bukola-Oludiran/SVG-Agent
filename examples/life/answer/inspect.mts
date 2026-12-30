/** Independent contact tests on the lofted skin and metal that go to
 * the ink pass. Positions use the common 3D set, not camera coordinates. */
import {type V,add,dist,Y} from '../../../src/construction/space.ts'
import {inspectEyes,facialPose,type Beat} from '../../../src/construction/response/acting.ts'
import {workingHands} from '../../../src/construction/winding/print.ts'
import {collider,distanceTo} from '../../../src/construction/handoff/collisions.ts'
import {clockKey,trailingStuds} from '../../../src/construction/handoff/key.ts'
import {perch} from '../wind/score.mts'
import {free,land,lift} from './timeline.mts'
import type {Action} from './score.mts'

const studs=new Map(Object.entries(trailingStuds(clockKey())))
const eps=1e-7
export function inspect(s:Action){
  const {t,o,a,q,frame,oBeat,aBeat}=s
  const problems:string[]=[]
  function check(ok:boolean,k:string){if(!ok)problems.push(k)}
  const contact=t>=land
  const palm=workingHands(o,0,false,true).surfaces.filter(s=>s.name==='palm').at(-1)!
  const glove=collider(palm)
  const soles=q.toes.map((p,i)=>({foot:p,pad:o.pads[i]!,gap:distanceTo(p,glove),slip:dist(p,o.pads[i]!)}))
  check(soles.every(sole=>contact?Math.max(sole.gap,sole.slip)<eps:sole.gap>eps),'perch on glove')
  check(dist(add(o.grip.right.force,Y,o.grip.bearing),Y)<eps,'carried weight')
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
  const brace=a.grip.left.contacts.map(c=>Math.abs(a.grip.at(c.point)[1]-perch[1]))
  check(t<=free?brace.length===5&&Math.max(...brace)<eps:brace.length===0,'Ama • ledge')
  const person=(actor:typeof o|typeof a,beat:Beat)=>{
    const id=actor.v.job.actor
    const arms=[actor.left.report,actor.right.report]
    const eyes=inspectEyes(actor.v,beat)
    const legs=(['left','right'] as const).map(side=>{
      const leg=actor.v.limb(side,'Leg'),foot=actor.stance.feet[side]
      const low=Math.min(foot.heel[1],foot.toe[1])
      check(low>=-eps&&(foot.ground==='air'||low<=eps),id+' • floor')
      return {residual:Math.max(leg.chain.residual,dist(leg.c,foot.ankle)),under:foot.ground,low}
    })
    check(legs.some(l=>l.under!=='air'),id+' • foot support')
    const reach=Math.max(...legs.map(l=>l.residual),...arms.map(r=>r.error))
    check(reach<eps,id+' • reach')
    check(eyes.every(p=>Number.isFinite(p.ahead)&&p.error<eps),id+' • eyeballs')
    const {smile,mouth,blink}=facialPose(beat)
    return {id,actorTime:beat.time,reach,eyes,look:beat.focus,smile,mouth,blink,legs,
      turns:actor.stance.neck,wrists:arms.map(r=>r.wristAngle)}
  }
  const oru=person(o,oBeat),ama=person(a,aBeat)
  const {azimuth,elevation,id}=frame
  return {t,cut:id,azimuth,elevation,ok:!problems.length,problems,oru,ama,contact,soles,
    support:o.weight,yieldBy:o.yieldBy,brace,key,location:t<=lift?'clock':contact?'glove':'air'}
}
/** Sample the same set marks before and after moving a camera. */
export function landmarks(a:Action):V[]{
  return [a.q.eye,a.q.beak,...a.q.toes,...a.o.pads,a.oBeat.focus,a.aBeat.focus,
    ...[a.o,a.a].flatMap(p=>[p.v.get('head'),p.v.head.x,p.v.head.y,p.v.head.z,
      p.stance.feet.left.toe,p.stance.feet.right.heel,p.right.report.wrist,p.left.report.wrist,
      p.right.report.shoulder,p.left.report.shoulder,...p.grip.right.hand.digits.flatMap(d=>d.joints.map(q=>p.grip.at(q)))])]
}
