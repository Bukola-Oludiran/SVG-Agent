/** Bring the train to rest under the lantern. Integrate in world space,
 * then express the two hinges back in the deck axes. */
import {type V,add,sub,mul,Y,turn} from '../../../src/construction/space.ts'
import {movingFloor,suspend} from '../../../src/construction/lantern/swing.ts'
import {spin,change,apply} from '../../../src/construction/handoff/geometry.ts'
import {within} from '../../../src/construction/performance/actions.ts'
import {bear,cradle} from '../../../src/construction/lantern/grip.ts'
import {workingElbow} from '../../../src/construction/winding/reach.ts'
import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
import {at,ease,pulse,loose,type Body,type Arc} from '../station/company.mts'
import {mount,head,kilos,gravity,type Lamp} from '../lantern/motion.mts'

export const flashes=[390,434] as const
export const power=(t:number)=>Math.max(...flashes.map(s=>pulse(t,s,12,19)),ease(t,965,1005)*(1-ease(t,1335,1424)))

function floor(t:number){
  const stop=at(t)([1,-21.1],[113,-5.42],[164,1.732],[202,4.546],[247,4.764],
    [1422,4.764],[1496,4.91],[1557,8.243],[1640,19.987])
  const bank=at(t)([180,0],[199,2.33],[218,-1],[257,.239],[292,0],[1499,0],[1528,-1.41],[1559,.612],[1596,0])
  const heave=.051*Math.sin(t*.062)-.113*pulse(t,201,14,21)
  return movingFloor([0,heave,stop],[0,.58*Math.cos(t*.041),bank])
}

function grip(t:number):V{
  const k=at(t)
  const x=k([1,2.222],[176,2.257],[202,2.442],[221,2.157],[299,2.298],[340,2.295],
    [369,2.54],[390,2.481],[408,2.53],[434,2.461],[471,2.488],[606,2.347],
    [900,2.352],[958,2.413],[1003,2.545],[1200,2.57],[1355,2.523],[1491,2.247],[1590,2.334])
  const y=k([1,5.521],[172,5.451],[201,5.011],[222,5.832],[263,5.347],[332,5.738],
    [370,6.416],[390,7.137],[409,6.533],[434,7.117],[471,6.453],[594,5.292],
    [891,5.472],[925,5.413],[960,6.132],[999,6.866],[1026,6.757],[1312,6.814],[1416,5.612],
    [1503,5.337],[1528,5.728],[1562,5.364],[1621,5.519])
  const z=k([1,1.529],[177,1.591],[206,1.77],[239,1.542],[329,1.587],[369,1.802],
    [391,1.789],[411,1.915],[435,1.784],[511,1.719],[620,1.56],[903,1.633],[979,1.844],
    [1064,1.77],[1295,1.8],[1396,1.66],[1502,1.549],[1534,1.401],[1590,1.555])
  return [x,y,z]
}

let solve:ReturnType<typeof suspend>
export function lantern(t:number):Lamp{
  solve??=suspend({first:1,last:1800,fps:30,substeps:8,length:1.52,gravity,drag:1.45,anchor:f=>floor(f).world(grip(f))})
  const pitch=at(t)([1,22],[196,15],[227,30],[306,24],[390,14],[408,24],[435,11],
    [597,28],[903,26],[1017,16],[1234,17],[1496,23],[1537,12],[1568,21])
  const bar={center:grip(t),basis:spin([pitch,0,0])}
  const s=solve(t),rig=mount(bar,floor(t),s.axis)
  const kg=kilos.light,tension=kg*head*s.reaction
  const velocity=mul(sub(grip(t+.01),grip(t-.01)),1500)
  const effort=.092+(.563+.218*Math.max(0,s.reaction/gravity-1))*kg/kilos.heavy
  return {...rig,t,velocity,kg,force:mul(rig.axis,-tension),effort,closing:1,spin:s.velocity,tension}
}

function hold(p:Body,lamp:Lamp){
  const {bar}=lamp
  const basis=change(spin([0,-21,0]),v=>apply(bar.basis,v))
  const spec=cradle('oru',within({center:bar.center,basis},p.place),1)
  const job=p.stance.job
  const pole=workingElbow(job,{wrist:spec.wrist,frame:spec.basis,hand:{spec}})
  const angle=at(bar.center[1])([4.88,0],[5.41,1],[5.894,16],[6.271,37],[6.588,60],[6.824,63],[7.15,56])
  const {joint}=shoulderPivot(job.pose,'left').at(spec.wrist,'follow')
  const guide=turn(sub(pole,joint),sub(spec.wrist,joint),angle)
  return {spec,pole:add(joint,guide)}
}

export function carry(p:Body,lamp:Lamp,other:Arc){
  const {bar,force,center,closing,effort}=lamp
  const actor=loose(p,hold(p,lamp),other)
  bear(actor.left.seat,within(bar,p.place),closing,turn(force,Y,-p.place.yaw),effort)
  actor.grip.center=p.place.local(bar.center)
  actor.grip.mass=p.place.local(center)
  return actor
}
