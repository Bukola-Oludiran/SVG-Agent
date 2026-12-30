/** Regrip an asymmetric object without changing hands in a cut.
 * All contacts, including the two raised studs, use the prop frame.
 * Geometry and pressure are in head lengths and normalized units. */
import {type V,add,sub,mul,mix,dist,dot,norm,cross,clamp,Y,Z} from '../space'
import {captain} from '../life/company'
import type {Basis} from '../life/model'
import {type Character,type HandSpec,articulate} from '../handoff/hand'
import {press,receivingPose,receiving,seatedAt,planeContact,type Bearing,type SurfaceName} from '../handoff/grip'
import {type ArmSeat,keyBalance} from '../handoff/load'
import {apply,change,reverse,axes} from '../handoff/geometry'
import {trailingStuds} from '../handoff/key'

const targets=trailingStuds()
export const drivers=['thumb','index','middle'] as const

/** Three-point opposition on the same bow as the transfer. These are
 * local joint angles, fitted to the two bosses and the back of the rim.
 * Keep the small fingers free to finish their curl after the pinch. */
export function windingPose(opening=0,effort=0,actor:Character='ama'):HandSpec{
  const u=clamp(opening),v=clamp(effort)
  if(actor==='sena'){
    const {thumb:t,index:i,middle:m,size,wrist,angles}=captain.grip
    return {side:'right',size,cup:.38,tension:.17+.83*v,wrist:[...wrist],basis:axes(...angles),
      thumb:[t[0]-8*u,t[1]+10*u,t[2],t[3]],fingers:[
        [i[0],i[1]-33*u,i[2]-10*u,i[3]-7*u],[m[0],m[1]-32*u,m[2]-15*u,m[3]-10*u],
        [4,68-24*u+5*v,85-25*u+6*v,38-11*u+4*v],[10,71-20*u+4*v,80-22*u+7*v,39-8*u+5*v]]}
  }
  // Oru's glove reaches the same stud centres with a shorter span.
  // Fit the wrist, thumb and two fingers together in the key frame.
  if(actor==='oru')return {
    side:'right',size:.798,cup:.38,tension:.17+.83*v,
    wrist:[-.9725348864389226,-.006853039224097848,.12706899205339628],
    basis:axes(21.34671663415201,19.617706214662892,221.89664301876883),
    thumb:[68.69332359866937-8*u,56.5203284043061+10*u,17.9516968856168,22.45841929445667],
    fingers:[
      [-2.271899728517292,41.83769679645964-33*u,104.19617564331199-10*u,52.98260061735667-7*u],
      [-5.4799871681958985,72.337293105545-32*u,59.15686654526738-15*u,39.44038689468784-10*u],
      [4,68-24*u+5*v,85-25*u+6*v,38-11*u+4*v],
      [10,71-20*u+4*v,80-22*u+7*v,39-8*u+5*v]
    ]
  }
  return {
    side:'right',size:.875,cup:.38,tension:.17+.83*v,
    wrist:[-1.0105038073356882,-.00996102936972645,.14184918291630008],
    basis:axes(21.297362332714194,18.36503444662218,224.00196522067063),
    thumb:[69.55243629255-8*u,55.95429726440344+10*u,18.26497814607,22.043436773766],
    fingers:[
      [-4.4171819687,46.00765984469-33*u,103.18566282747663-10*u,54.00074718028-7*u],
      [-3.2670237377,70.343568243503-32*u,62.538623779032-15*u,40.57152320636-10*u],
      [4,68-24*u+5*v,85-25*u+6*v,38-11*u+4*v],
      [10,71-20*u+4*v,80-22*u+7*v,39-8*u+5*v]
    ]
  }
}
export type Position={center:V,basis:Basis}
export type Free={wrist:V,basis:Basis,spec?:HandSpec}
/** Share is the fraction of the unsupported weight borne by the right
 * hand. Bearing is the fraction held by the spindle bearing itself.
 * Resistance is a separate couple about the key. */
export type WindGrip=Position&{
  share:number,bearing:number,resistance:number,
  open:number,cradle:number,relax?:number,
  /** Fraction of total weight borne by a second actor. */
  partner?:number,
  left?:Free,right?:Free,brace?:{height:number,load:number}
}
export function windSupport(input:WindGrip,actor:Character='ama'){
  const {center,basis,share,bearing,resistance,open,cradle,relax=0,partner=0}=input
  for(const n of [share,bearing,resistance,open,cradle,relax,partner])
    if(!Number.isFinite(n)||n<0||n>1)throw Error('Grip and pressure must be between 0 and 1')
  if(bearing+partner>1)throw Error('Excess external support')
  if(resistance>0&&(bearing<1||open>0||share<1))throw Error('Engage the drive before turning')
  const at=(p:V)=>add(center,apply(basis,p))
  const local=(p:V)=>reverse(basis,sub(p,center))
  const mass=at(keyBalance)
  const seat=(right:boolean):ArmSeat=>{
    const free=right?input.right:input.left
    const spec=free?.spec?structuredClone(free.spec):right?windingPose(open,resistance,actor):receivingPose(cradle,relax,actor)
    if(spec.side!==(right?'right':'left'))throw Error('Check the free hand side')
    const load=(1-bearing-partner)*(right?share:1-share)
    if((load>0||right&&resistance>0)&&(free||(right?open>0:cradle<1)))
      throw Error('Support the key before applying weight')
    if(free){
      spec.wrist=local(free.wrist)
      spec.basis=change(free.basis,p=>reverse(basis,p))
    }
    const hand=articulate(actor,spec),contacts:Bearing[]=[]
    if(right&&!free&&open===0){
      for(const part of drivers){
        const side=part==='thumb'?-1:1
        const pad=planeContact(hand.drawing.surfaces.find(s=>s.name===part)!,side)
        const target=targets[part].center
        if(dist(pad.point,target)>1.e-7)throw Error('Lost metal contact at '+part)
        const normal=mul(Z,side)
        // Remove solver roundoff at the tangent plane. A negative error
        // as small as 4e-15 can make two coplanar triangles cross.
        const rows=hand.digits.find(d=>d.id===part)!.pad.rows
        for(const row of rows)for(const p of row)
          if(Math.abs(p[2]-target[2])<1e-10)p[2]=target[2]
        const pressure=clamp(.12+.36*share*(1-partner)+.52*resistance)*(part==='thumb'?1:part==='index'?.91:.79)
        contacts.push(press(hand,part,pressure,{point:pad.point,clearance:(pad.point[2]-target[2])*side,normal}))
      }
    }
    if(!right&&!free&&cradle>0){
      for(const part of receiving)if(cradle>=seatedAt[part]){
        const weight=part==='thumb'?.12+.88*load:load*(
          {palm:.62,index:.56,middle:.53,ring:.91,little:.76} as Record<string,number>)[part]!
        contacts.push(press(hand,part,weight))
      }
    }
    if(!right&&input.brace){
      if(!free||cradle!==0)throw Error('Release the left hand before bracing')
      const normal=reverse(basis,Y)
      const below=(p:V)=>dot(p,normal)+center[1]-input.brace!.height
      for(const d of hand.digits){
        const point=d.pad.rows.flat().reduce((a,b)=>below(a)<below(b)?a:b)
        if(Math.abs(below(point))>1e-7)throw Error('Missing brace contact at '+d.id)
        contacts.push(press(hand,d.id as SurfaceName,input.brace.load,{normal,point,clearance:below(point)}))
      }
    }
    const wrist=at(spec.wrist)
    const force=mul(Y,load)
    const torque=add(cross(sub(mass,wrist),force),basis.x,right?resistance:0)
    const joints=hand.digits.map(d=>({id:d.id,points:d.joints.map(at)}))
    return {actor,hand,contacts,wrist,force,torque,joints,load,frame:change(spec.basis,p=>apply(basis,p))}
  }
  return {at,local,basis,center,mass,right:seat(true),left:seat(false),bearing,resistance,share}
}
export type WindingSupport=ReturnType<typeof windSupport>
export function attached(hand:HandSpec,prop:Position):Free{
  return {wrist:add(prop.center,apply(prop.basis,hand.wrist)),basis:change(hand.basis,p=>apply(prop.basis,p))}
}
/** Blend the two reference axes and restore an orthonormal hand frame.
 * For poses more than a quarter turn apart use an intermediate. */
export function between(a:Free,b:Free,t:number):Free{
  if(t<=0)return a
  if(t>=1)return b
  const y=norm(mix(a.basis.y,b.basis.y,t)),z=norm(cross(mix(a.basis.x,b.basis.x,t),y))
  return {wrist:mix(a.wrist,b.wrist,t),basis:{y,z,x:cross(y,z)}}
}
