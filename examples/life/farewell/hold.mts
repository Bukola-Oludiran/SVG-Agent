/** The lantern has lost its passenger. Keep the real handle and hinge. */
import {type V,mix,mul,sub,norm,lerp} from '../../../src/construction/space.ts'
import {spin} from '../../../src/construction/handoff/geometry.ts'
import {suspend} from '../../../src/construction/lantern/swing.ts'
import {at,ease} from '../station/company.mts'
import {floor,lantern,head,kilos,gravity,mount,type Lamp} from '../lantern/motion.mts'
import {range,pause} from './score.mts'

const rest=lantern(pause.first+814,'light')
const deck=(t:number)=>floor(t+814)
const {fps}=range

/** Ease the handle, then allow the cage to follow on its own bearing. */
function lift(t:number):V{
  const k=at(t),[a,b,c]=rest.bar.center
  const x=k([575,a],[608,2.159],[669,2.237],[771,2.129],[829,2.198],[865,2.26],[927,2.224],
    [961,2.312],[997,2.573],[1041,2.651],[1069,2.497],[1094,2.636],[1121,2.476],
    [1155,2.561],[1248,2.541],[1326,2.469],[1420,2.19],[1512,2.269],[1603,2.448],[1763,2.195],[1800,2.222])
  const y=k([575,b],[624,5.355],[694,5.138],[765,5.207],[812,5.39],[850,5.832],[876,5.643],
    [927,5.838],[960,4.927],[1008,6.487],[1039,6.783],[1050,6.624],[1069,7.202],
    [1093,6.532],[1121,7.233],[1147,6.837],[1221,6.724],[1281,6.54],[1352,5.791],
    [1387,5.344],[1420,5.217],[1466,5.611],[1530,5.697],[1597,5.434],[1677,5.578],[1757,5.357],[1800,5.521])
  const z=k([575,c],[621,1.484],[747,1.624],[845,1.744],[893,1.671],[967,1.501],[1004,1.922],
    [1051,1.882],[1069,1.783],[1094,1.913],[1121,1.812],[1162,1.877],[1288,1.83],
    [1397,1.526],[1484,1.588],[1590,1.692],[1733,1.476],[1800,1.529])
  return [x,y,z]
}

function heading(t:number){
  return at(t)([572,21],[652,18],[799,21],[846,34],[880,17],[935,27],[987,25],
    [1046,22],[1069,14],[1093,27],[1121,8],[1171,14],[1283,18],[1372,23],[1440,16],
    [1560,22],[1621,26],[1731,20],[1800,22])
}

function grip(t:number):V{
  if(t>=pause.last)return lift(t)
  const k=at(t)
  const [a,b,c]=rest.bar.center
  const x=k([180,2.294],[252,2.209],[294,2.301],[323,2.22],[382,a])
  const y=k([183,5.941],[235,5.366],[260,5.454],[285,5.212],[318,5.114],[382,b])
  const z=k([180,1.673],[241,1.539],[275,1.621],[303,1.518],[382,c])
  return [x,y,z]
}

let solve:ReturnType<typeof suspend>
function pendulum(t:number){
  solve??=suspend({first:168,last:range.end,fps,substeps:8,length:1.52,
    gravity,drag:.928,anchor:t=>deck(t).world(grip(t))})
  return solve(t)
}

let arc:ReturnType<typeof suspend>
function again(t:number){
  const release=lantern(pause.last+814,'light')
  arc??=suspend({first:pause.last,last:range.end,fps,substeps:8,length:1.52,
    gravity,drag:.928,anchor:u=>deck(u).world(grip(u)),
    initial:release.deck.vector(release.axis),velocity:release.spin})
  return arc(t)
}

function swing(t:number){
  const free=pendulum(t)
  if(t<=382)return free
  const settled=lantern(t+814,'light'),k=ease(t,382,pause.first)
  const axis=norm(mix(free.axis,settled.deck.vector(settled.axis),k))
  const velocity=mix(free.velocity,settled.spin,k)
  const reaction=lerp(free.reaction,settled.tension/(settled.kg*head),k)
  return {axis,velocity,reaction}
}

export function carried(t:number):Lamp{
  if(t>=pause.first&&t<=pause.last)return lantern(t+814,'light')
  const s=t>pause.last?again(t):swing(t)
  const bar={center:grip(t),basis:spin([heading(t),0,0])}
  const rig=mount(bar,deck(t),s.axis)
  const velocity=mul(sub(grip(t+.01),grip(t-.01)),fps/.02)
  const kg=kilos.light,tension=kg*head*s.reaction
  const effort=.092+(.563+.218*Math.max(0,s.reaction/gravity-1))*kg/kilos.heavy
  return {...rig,t:t>pause.last?t+814:1235+t,velocity,kg,force:mul(rig.axis,-tension),effort,closing:1,spin:s.velocity,tension}
}
