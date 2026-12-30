/** Contact measurements in set units and in the final projected view.
 * Compare the load-bearing triangles to key bosses and world prints. */
import {add,dist,turn,Y,Z} from '../../../src/construction/space.ts'
import {sole} from '../../../src/construction/winding/step.ts'
import {inspectEyes} from '../../../src/construction/response/acting.ts'
import {contacts} from './contact.mts'
import {violation} from '../../../src/construction/contact/rules.ts'
import {visits,clear} from '../../../src/construction/keeper/ratchet.ts'
import {fishBody} from '../../../src/construction/keeper/shoal.ts'
import {lidAt} from './wake.mts'
import {level} from './crossing.mts'
import {feeding} from './flight.mts'
import {act} from './scene.mts'
import type {Player} from './acting.mts'
import type {Frame} from './timeline.mts'
const eps=1e-7
export const ranges=[...visits,feeding]
export function bearing(frame:Frame,p:Player){
  const {m,plate}=p,{last,other,feet,place}=m
  return [last,other].flatMap(q=>{
    const foot=feet[q.side]
    const edges=foot.ground==='air'?[]:foot.ground==='flat'?['toe','heel'] as const:[foot.ground]
    return edges.map(key=>{
      const end=key as 'heel'|'toe'
      const local=foot[end],point=place.world(local)
      const anchor=add(q.pad,turn(Z,Y,q.yaw),sole[end])
      const [u,v]=frame.camera.screen(anchor),[x,y]=plate.project(local)
      return {end,point,side:q.side,print:q.i,gap:Math.abs(point[1]-level),slip:dist(point,anchor),
        pixels:Math.hypot(x-u,y-v),visible:u>=0&&v>=0&&u<1920&&v<1080}
    })
  })
}
export function inspect(s:ReturnType<typeof act>,exact=false){
  const {frame:f,pair,v,pip}=s,{t}=f
  const problems:string[]=[]
  const check=(ok:boolean,k:string)=>{if(!ok)problems.push(k)}
  function person(p:Player){
    const {actor,who:id}=p
    const arms=[actor.left.report,actor.right.report]
    const eyes=inspectEyes(actor.v,p.faceBeat)
    const legs=(['left','right'] as const).map(side=>{
      const leg=actor.v.limb(side,'Leg')
      const foot=p.m.feet[side]
      return Math.max(leg.chain.residual,dist(leg.c,foot.ankle))
    })
    const reach=Math.max(...legs,...arms.map(r=>r.error))
    const wrist=Math.max(...arms.map(r=>r.wristAngle))
    const loads=bearing(f,p)
    check(reach<eps,id+' reach')
    check(wrist<42,id+' wrist')
    check(eyes.every(p=>Number.isFinite(p.ahead)&&p.error<eps),id+' eyes')
    check(loads.every(q=>q.gap<eps&&q.slip<eps&&q.pixels<.001),id+' pivot')
    const parts=p.portrait.plan.items[0]!
    if(parts.type!=='head')throw Error('Missing portrait')
    return {actor:id,head:p.m.place.world(actor.v.get('head')),neck:actor.stance.neck,reach,wrist,
      left:actor.left.report,right:actor.right.report,eyes,focus:p.m.place.world(p.focus),loads,
      smile:parts.smile,mouth:parts.mouth,blink:parts.blink,purse:parts.purse}
  }
  const people=pair?[person(pair.o),person(pair.a)]:[]
  const contact=pair?contacts(f,pair,exact):undefined
  const key=contact?.key??[]
  if(contact)problems.push(...contact.problems)
  const touch=ranges.some(q=>t>=q.land&&t<=q.leave)
  const dock=pip?.dock,goal=pip?.goal
  const pixels=goal&&pip?Math.hypot(goal[0]-pip.tip[0],goal[1]-pip.tip[1]):undefined
  if(touch)check(!!dock&&!violation({kind:'touch',gap:dock.miss})&&pixels!==undefined&&pixels<.001,'Bill placement')
  else if(dock)check(dock.miss>eps,'Unexpected contact')
  const stretch=Math.max(v.w.spine.maxStretch,v.w.near.maxStretch,v.w.far.maxStretch,fishBody(t).maxStretch)
  check(stretch<eps,'Bone lengths')
  if(t>=clear&&t<=780)check(v.time.latch===1,'Open the catch')
  if(t>=796)check(Math.abs(v.time.minute)<eps&&Math.abs(v.time.hour-180)<eps,'Settle at six')
  return {t,cut:f.id,ok:!problems.length,problems,people,key,contact,touch,tip:pip?.tip,target:pip?.target,goal,pixels,
    miss:dock?.miss,stretch,eye:lidAt(t).size,minute:v.time.minute,hour:v.time.hour}
}
