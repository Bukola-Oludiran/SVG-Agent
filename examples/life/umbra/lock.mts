/** The lamp is at the origin of the optical axis. The opal is at
 * distance one. Project a posed bird onto it by similar triangles. */
import type {P,V} from '../../../src/construction/space.ts'
import {placement,tracking} from '../../../src/construction/travel/course.ts'
import {bird,printBird} from '../station/pip.mts'
import {at,ease} from '../station/company.mts'
import {shove} from '../station/style.mts'

export const strikes=[1258,1276,1292,1306,1318,1328] as const
export const engraving={x:-43,y:21,size:235,wing:498.33,bank:15.7}
export type Print=typeof engraving
const distance=.288
const span=engraving.size*distance

function find(t:number){
  const delta=at(t)
  const x=delta([1033,195],[1061,67],[1096,-53],[1130,-17],[1166,-62],[1197,12],[1217,-5],[1231,0])
  const y=delta([1033,431],[1065,108],[1093,-41],[1131,27],[1168,-24],[1196,13],[1219,-3],[1231,0])
  const u=delta([1033,.364],[1071,.406],[1091,.409],[1130,.356],[1169,.226],[1195,.325],[1217,.284],[1231,distance])
  const wing=delta([1030,394],[1098,438],[1151,470],[1176,484.1],[1204,495.51],[1229,engraving.wing])
  const bank=delta([1033,24],[1060,41],[1091,-14],[1128,9],[1166,27],[1195,-7],[1218,21],[1231,engraving.bank])
  return {u,x,y,wing,bank}
}

function glimpse(t:number){
  const c=at(t)
  return {u:c([740,.438],[780,.381],[812,.655]),x:c([740,399],[771,62],[784,-43],[812,-537]),
    y:c([738,-69],[766,4],[784,-18],[813,-203]),wing:433+.741*(t-737),
    bank:c([741,-23],[773,8],[806,38])}
}

export function projection(t:number){
  const {u,x,y,wing,bank}=t<900?glimpse(t):find(t)
  const body={x:engraving.x*distance+x,y:engraving.y*distance+y,size:span,wing,bank}
  const shade={x:body.x/u,y:body.y/u,size:span/u,wing,bank}
  return {u,body,shade}
}

export function projectBird({x,y,wing,size,bank}:Print){
  const q=bird(wing,[[0,0,0],[0,0,0]])
  const cam=tracking(q.here,-5,1,71,1920/size,bank)
  const {flat}=cam.plate(placement([0,0,0],0),q.here)
  const point=(p:V):P=>[flat(p)[0]+x-960,flat(p)[1]+y-540]
  const marks=[q.eye,q.beak,q.here,...Array.from({length:8},(_,i)=>q.feather(i,false).tip)].map(point)
  const paint=(solid=false)=>shove(x-960,y-540,printBird(q,cam,solid?'silhouette':'color'))
  return {marks,paint}
}

const target=projectBird(engraving).marks
export function registration(t:number){
  const {marks}=projectBird(projection(t).shade)
  return Math.max(...marks.map(([x,y],i)=>Math.hypot(x-target[i]![0],y-target[i]![1])))
}

export function linkage(t:number){
  if(t<900)return [ease(t,769,775)-ease(t,790,800),0,0,0,0,0]
  return strikes.map(s=>ease(t,s-7,s))
}
