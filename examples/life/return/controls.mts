/** Independent checks. Never put an intentional error on either Xsheet. */
import {act as chase} from '../passage/score.mts'
import {add} from '../../../src/construction/space.ts'
import {running} from '../../../src/construction/travel/runner.ts'
import {exchange,onStage} from '../../../src/construction/performance/actions.ts'
import {runner,owners,bind} from '../../../src/construction/performance/custody.ts'
import {inspectPair} from '../../../src/construction/performance/inspect.ts'
import {act,recipe,type Frame,type Take} from './score.mts'
import {check,iris} from './set.mts'
import {camera} from './camera.mts'
import {isDeepStrictEqual as same} from 'node:util'

export function slipped(take:Take={}){
  const f=act(35,take)
  const shift=.027
  const original=check(f,{exact:false})
  // Move the desired material mark while leaving the real metal and
  // loaded hands in place. A nearest-surface test alone would pass.
  const bad=check({...f,key:{...f.key,center:add(f.key.center,f.key.basis.x,shift)}},{exact:false})
  const slip=Math.max(...bad.contacts.map(c=>c.slip))
  const gap=Math.max(...bad.contacts.map(c=>c.gap))
  return {control:'moved grip mark',shift,gap,slip,faults:bad.faults,unchecked:bad.unchecked,
    detected:original.ok&&!bad.ok&&gap<1e-7&&Math.abs(slip-shift)<1e-7&&bad.faults.some(s=>s.includes('slip'))}
}
export function historical(t=641){
  const s=chase(t,{quality:'detailed',pass:'color'})
  if(s.kind!=='race')throw Error('Choose a chase frame')
  const race=s
  function player(p:typeof race.a){
    const {actor,m,portrait}=p
    const dress={feet:actor.stance.feet,flutter:Math.sin((m.phase-.36)*Math.PI),
      stream:{phase:m.phase,time:race.w,air:m.air}}
    return {actor,portrait,place:m.place,dress}
  }
  const load=exchange(recipe({carrier:'ama'}),100),key=onStage(s.a.actor.grip,s.a.m.place)
  const q=inspectPair(player(s.a),player(s.o),{prop:{key,load}})
  return {control:'Chapter V on the current solver',t,ok:q.ok,unchecked:q.unchecked,hits:q.hits,faults:q.faults}
}
export function runAgain(){
  const s=chase(409,{quality:'detailed'})
  if(s.kind!=='race')throw Error('Expected a chase pose')
  return (['oru','ama'] as const).map(carrier=>{
    const x=recipe({carrier}),book=owners(x),cue=runner(bind(book,x),100)
    const runners=[s.a,s.o].map(p=>{
      const actor=running(p.actor.job,p.m,{...p.drive,key:undefined,...cue})
      return {actor:p.who,contacts:actor.grip.right.contacts.length}
    })
    return {carrier,book,runners,ok:runners.every(r=>r.contacts===(r.actor===carrier?3:0))}
  })
}
function info(f:Frame){
  const players=[f.lead,f.other]
  return {
    feet:players.map(p=>[p.marks.left.print,p.marks.right.print,p.marks.left.at,p.marks.right.at,p.marks.feet.left.ankle,p.marks.feet.right.ankle]),
    heads:players.map(p=>[p.eye,p.head,p.face]),base:players.map(p=>[p.place.p,p.place.yaw,p.dress.stream]),
    set:[iris(f.t),...(['river','tower','close'] as const).map(k=>{
      const c=camera(f.t,k)
      return [c.at,c.eye,c.width,c.roll,c.focal]
    })],
    pose:players.map(p=>p.actor.job.pose.points),
    key:f.key,share:f.load.share,
    hands:players.map(({actor:p})=>[p.grip.left.hand.spec,p.grip.right.hand.spec,p.grip.left.contacts,p.grip.right.contacts]),
    free:players.map(({actor:p,lead})=>p[lead?'left':'right'].seat.wrist)
  }
}
export function retime(carrier:'oru'|'ama',delay=6){
  const changes:Record<string,number[]>={}
  for(let t=1;t<=240;t++){
    const a=info(act(t,{carrier})),b=info(act(t,{carrier,delay}))
    for(const k of Object.keys(a) as (keyof typeof a)[])if(!same(a[k],b[k]))(changes[k]??=[]).push(t)
  }
  return {carrier,delay,rows:240,changes}
}
