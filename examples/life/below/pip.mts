/** Fold each primary about its own pin. The tail covers the toes on the dive. */
import {add,cross,mul,turn,type V,type P} from '../../../src/construction/space.ts'
import {placement,tracking} from '../../../src/construction/travel/course.ts'
import {bird,printBird} from '../station/pip.mts'
import {shove} from '../station/style.mts'
import type {Bird} from '../answer/flight.mts'
import type {Print} from '../umbra/lock.mts'

type Flight=Print&{fold?:number,look?:number,shut?:number,gape?:number}
function plumage(q:Bird,fold:number){
  return (i:number,far:boolean)=>{
    const f=q.feather(i,far)
    if(!fold)return f
    const spread=(far?-28:-32)+i*.76
    const target=turn(q.axis,q.normal,spread)
    const width=cross(q.normal,target)
    const aim=turn(target,width,far?16:-12)
    const blend=(a:V,b:V)=>add(mul(a,1-fold),b,fold)
    const chord=blend(f.chord,mul(aim,.59+i*.018))
    return {root:f.root,chord,width:blend(f.width,mul(width,.715)),tip:add(f.root,chord,1.12)}
  }
}

function pose(p:Flight){
  const q=bird(p.wing,[[0,0,0],[0,0,0]])
  const tip=p.look??0
  const hx=turn(q.hx,q.normal,tip),hy=turn(q.hy,q.normal,tip)
  const head=(x:number,y:number)=>add(add(q.hinge,hx,x/100),hy,y/100)
  return {...q,hx,hy,eye:head(-11,1),beak:head(-61,-11),shut:p.shut??q.shut,gape:p.gape??q.gape,
    feather:plumage(q,p.fold??0)}
}

export function pip(p:Flight){
  const q=pose(p)
  const cam=tracking(q.here,-5,1,71,1920/p.size,p.bank)
  const {flat}=cam.plate(placement([0,0,0],0),q.here)
  const project=(v:V):P=>[flat(v)[0]+p.x-960,flat(v)[1]+p.y-540]
  const tips=Array.from({length:8},(_,i)=>project(q.feather(i,false).tip)[1])
  const paint=(solid=false)=>shove(p.x-960,p.y-540,printBird(q,cam,solid?'silhouette':'color'))
  return {eye:project(q.eye),beak:project(q.beak),tips,cam,paint}
}
