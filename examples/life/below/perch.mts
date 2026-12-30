/** The stop is bolted to the inner rim. The weight turns the spring.
 * Rotate finger marks with the rail until the ratchet releases. */
import {type P,rad,star,navy,snow,ice,glint,stroke,path,rect,
  repeat,rotate,rim,round,shove,group} from '../station/style.mts'
import {type V,dot} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {type Turning,turning,wall} from '../../../src/construction/clockwork/round.ts'
import {loop} from '../station/style.mts'
import {pin,wheel,jewel} from '../wind/metal.mts'
import {ease,pulse} from '../station/company.mts'

const rest=rect(-970,0,973,54,'@warmStrip',navy,7,24)+stroke('M-952 8H-30',glint,4)
  +rect(-941,38,935,9,'@lacquer',navy,2)
  +path('M-857 54C-477 54 -186 75 -109 408C-237 122 -418 120 -712 102Z','@fuselage',navy,6)
  +stroke('M-702 92Q-221 104 -149 284','@brass',8)
  +repeat(8,i=>pin(-462+i*51,25,9.315,i%2===1))
  +shove(-955,26,jewel(0,0,44,.847)+star(-6,-7,21,snow))
const bracket=path('M-66 59Q67 186 86 329Q159 479 449 462L632 318L515 197L243 275L63 -38Z','@fuselage',navy,8)
  +stroke('M14 54Q115 102 155 266Q201 429 446 404','@brass',14)
  +stroke('M41 52Q144 122 176 265Q220 392 434 391',ice,4)
  +repeat(6,i=>pin(164+46*i,354+32*Math.sin(i*.38),12,true))
const lock=round(0,0,123,'@lacquer',navy,6)+rim(115,'@brass',11)+rim(98,ice,4)

function model(a:number,k:number){
  return bracket+rotate(a,rest)+rotate(-46*k,hook())+spindle(a)
}
function spindle(a:number){
  return lock+wheel(92,20,6,a*3,'@brass',navy,4.24)+pin(0,0,43,true,a)
}
function hook(){
  return path('M5 10L-107 59Q-145 74 -166 54L-138 78L-165 101L-105 98L30 46Z','@brass',navy,6)
    +pin(-99,77,10.51)
}

export function perch(t:number){
  const shudder=pulse(t,1060,3,8)-.46*pulse(t,1068,5,6)+.31*pulse(t,1075,5,7)
  const click=ease(t,1126,1132),open=ease(t,1134,1149)
  const a=-.61-2.37*shudder+.416*Math.sin(t*.176)-1.63*click-78*open
  const mark=(d:number):P=>[1677+d*Math.cos(a*rad),883+d*Math.sin(a*rad)]
  const marks=[mark(-739),mark(-619)]
  const art=group('pallet',shove(1677,883,model(a,click)))
  return {angle:a,click,marks,art,hold:ease(t,1052,1059)*(1-ease(t,1134,1139)),center:mark(-679)}
}

export function smallPerch(t:number){
  const p=perch(t)
  const project=([x,y]:P):P=>[.294*(x-998)-8,.294*(y-883)+111]
  const art=shove(...project([0,0]),p.art,0,.294,ease(t,1011,1029))
  return {art,marks:p.marks.map(project),hold:p.hold}
}

export function localMetal(cam:Camera,[u,v]:P,k:number){
  return turning(([x,y,z]:V):P=>{
    const p:V=[x,-y,z]
    return [u+k*dot(p,cam.x),v-k*dot(p,cam.y)]
  })
}

export const bearingLimits={lo:-77,hi:32}
function bearing(v:Turning,angle:number){
  const band=(lo:number,hi:number,color:string)=>path(wall(v,{lo,hi,r:123}),color,navy,3.2)
  const side=band(bearingLimits.lo,bearingLimits.hi,'@iron')+band(-68,-54,'@brass')+band(6,26,'@warmStrip')
  const dial=group('ratchet',spindle(angle),v.matrix(bearingLimits.hi))
  return group('latch-side',side)+dial
}

function rail(cam:Camera,angle:number){
  const point=(x:number,y:number,z:number):P=>[x+cam.x[2]*z,y-cam.y[2]*z]
  const face=(y:number)=>loop([point(-932,y,-38),point(0,y,-38),point(0,y,0),point(-932,y,0)])
  const ledge=path(face(cam.eye[1]>0?0:53),'@brass',navy,5)
  const cap=turning(([x,y,z])=>point(x-955,y+26,z))
  const jewel=path(wall(cap,{r:44,lo:-38,hi:0}),'@iron',navy,4)
  return rotate(angle,ledge+jewel+rest)
}

export function ratchet(cam:Camera,seat:ReturnType<typeof perch>){
  const v=localMetal(cam,[0,0],1)
  const seatBack=group('bracket',bracket,v.matrix(-69))
  const tongue=group('hook',rotate(-46*seat.click,hook()),v.matrix(3))
  const art=seatBack+rail(cam,seat.angle)+tongue+bearing(v,seat.angle)
  return group('pallet',shove(1677,883,art))
}
