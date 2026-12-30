/** A fall measured in head lengths and seconds. The two loads have
 * exactly the same flight. Change the time to brake the handle, then
 * let the response propagate upstream from wrist to support foot. */
import {type V,add,mul,clamp,lerp,Y,rad,sub,dot} from '../../../src/construction/space.ts'
import {movingFloor,suspend,hanger} from '../../../src/construction/lantern/swing.ts'
import {link} from '../../../src/construction/lantern/hardware.ts'
import {spin,reverse,apply} from '../../../src/construction/handoff/geometry.ts'
import {at,ease,pulse} from '../station/company.mts'
import {contact,escape,range} from './shots.mts'

export type Load='light'|'heavy'
export const kilos={light:.76,heavy:11.4},head=.228
const {fps}=range
export const gravity=9.81/head
const fall=8, entry=6.135
export const free=contact-fall
export const socket:V=[2.383,entry+gravity*.5*(fall/fps)**2,1.54]
export const heading=29
export function floor(t:number){
  const c=at(t)
  const roll=c([110,0],[207,-2],[300,1.65],[374,-1.4],[436,-.36],[485,2.2],
    [544,-5.2],[582,1.54],[627,-1.5],[724,.84],[788,-.33],[910,-2.45],[987,.34],
    [1050,-1.1],[1095,3.1],[1202,-1.56],[1280,0])
  const heave=.126*Math.sin(t*.043)+.053*Math.sin(t*.079)-pulse(t,546,22,26)*.17
  return movingFloor([0,heave,(t-500)*.62],[0,.79*Math.sin(t*.034),roll])
}
export const gust=(t:number)=>pulse(t,547,31,51)
export function ballast(t:number,load:Load){
  return load==='heavy'?ease(t,380,404)*(1-ease(t,escape-5,escape+1)):0
}
export const mass=(t:number,load:Load)=>lerp(kilos.light,kilos.heavy,ballast(t,load))
const dropSpeed=gravity*fall/fps**2
export function braking(load:Load){
  const time=load==='heavy'?12.8:3.4
  return {time,drop:dropSpeed*time*.5,impact:dropSpeed*fps**2/time}
}
const wave=(t:number)=>Math.sin((t-504)*.194)
export function anchor(t:number,load:Load):V{
  const c=at(t),d=t-contact
  if(d<=0)return add(socket,Y,-.5*gravity*(Math.max(0,t-free)/fps)**2)
  const heavy=load==='heavy'
  const {time,drop}=braking(load)
  const strain=heavy?(1-ease(t,escape-4,escape+3)):0
  const low=entry-drop
  const x=c([528,2.383],[542,heavy?2.807:2.478],[556,heavy?2.742:2.357],
    [579,heavy?2.51:2.41],[616,heavy?2.565:2.374],[652,heavy?2.4:2.29],
    [707,2.305],[755,2.359],[834,2.203],[876,2.278],[923,2.21],[954,2.594],
    [978,2.46],[1015,2.612],[1049,2.636],[1070,2.593],[1081,2.401],
    [1106,2.513],[1145,2.39],[1234,2.212])
  const z=c([528,1.54],[539,heavy?1.783:1.59],[565,heavy?1.582:1.47],[602,1.74],
    [633,1.689],[700,1.817],[765,1.771],[815,1.804],[899,1.736],[960,1.837],[1002,1.853],
    [1048,1.754],[1072,1.742],[1085,1.498],[1131,1.772],[1232,1.538])
  const w=d/time
  const h=d<time?entry-drop*w*(2-w):
    c([contact+time,low],[heavy?556:546,heavy?4.644:6.217],[heavy?569:562,heavy?4.534:5.947],
      [593,heavy?4.845:6.122],[611,heavy?4.747:6.06],[650,heavy?4.981:6.11],[674,heavy?4.962:5.98],
      [700,5.178],[752,5.278],[821,5.15],[903,5.294],[924,5.18],[953,4.495],
      [977,5.362],[1009,6.568],[1039,6.772],[1056,6.668],[1070,6.72],[1081,7.363],
      [1097,6.907],[1117,7.031],[1153,6.603],[1196,5.664],[1232,5.558])
  const shake=strain*ease(t,550,595)*(.013+.01*pulse(t,655,55)+.016*pulse(t,1020,37))
  const tuck=heavy?0:ease(t,531,551)
  return [x+shake*.46*wave(t)-.172*tuck,h+shake*(Math.sin(t*.783)+.52*Math.sin(t*1.035)),z-.181*tuck]
}
export function spindle(t:number,load:Load){
  const c=at(t)
  const yaw=c([528,heading],[545,load==='heavy'?43:33],[568,load==='heavy'?34:29],[631,27],
    [694,20],[811,25],[898,22],[959,33],[1010,25],[1069,21],[1084,18],[1133,13],[1167,1],[1221,21])
  return {center:anchor(t,load),basis:spin([yaw,0,0])}
}
const cache=new Map<Load,ReturnType<typeof suspend>>()
function curve(load:Load){
  if(!cache.has(load))cache.set(load,suspend({first:1,last:range.end,substeps:8,
    gravity,fps,length:1.52,drag:.928,anchor:t=>floor(t).world(anchor(t,load))}))
  return cache.get(load)!
}
export const hinge=link,stem=.814
export function mount(bar:ReturnType<typeof spindle>,deck:ReturnType<typeof floor>,direction:V){
  const axis=reverse(deck.basis,direction),{bail,cage,tilt}=hanger(bar.basis,axis)
  const pivot=add(bar.center,bail.y,-hinge)
  const center=add(pivot,cage.y,-stem)
  const atCage=(p:V)=>add(center,apply(cage,p))
  const atBail=(p:V)=>add(bar.center,apply(bail,p))
  const lean=Math.acos(clamp(dot(cage.y,Y),-1,1))/rad
  return {bar,deck,bail,cage,pivot,center,axis,lean,tilt,atCage,atBail}
}

export function lantern(t:number,load:Load){
  const s=curve(load)(t)
  const rig=mount(spindle(t,load),floor(t),s.axis)
  const kg=mass(t,load),supported=t<free||t>=contact
  const force=mul(rig.axis,supported?-kg*head*s.reaction:0)
  const effort=t<contact?0:clamp(.092+.563*kg/kilos.heavy+.218*Math.max(0,s.reaction/gravity-1)*kg/kilos.heavy)
  const closing=clamp((t-contact)/4.75)
  const velocity=mul(sub(anchor(t+.01,load),anchor(t-.01,load)),fps/.02)
  return {t,...rig,velocity,
    kg,force,effort,closing,spin:s.velocity,tension:s.reaction*kg*head}
}
export type Lamp=ReturnType<typeof lantern>
