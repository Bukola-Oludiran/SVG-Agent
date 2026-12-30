/** Rigid moving support and a spherical pendulum. Lengths use the
 * construction head. Frame numbers may be fractional. Save only the
 * recipe. A worker can start with any exposure, including a retake. */
import {type V,O,Y,add,sub,norm,mul,mix,clamp,dot,length,cross,perpendicular,rad} from '../space'
import {spin,apply,reverse} from '../handoff/geometry'
import type {Basis} from '../life/model'
export function movingFloor(center:V,turn:V){
  if(![...center,...turn].every(Number.isFinite))throw Error('Use finite deck positions and angles')
  const basis=spin(turn)
  const vector=(v:V)=>apply(basis,v)
  const world=(p:V)=>add(center,vector(p))
  const local=(p:V)=>reverse(basis,sub(p,center))
  return {center,turn,basis,vector,world,local}
}
export type Floor=ReturnType<typeof movingFloor>
export type Inputs={
  first:number,last:number,fps:number,substeps:number,
  length:number,gravity:number,drag:number,
  anchor:(t:number)=>V,
  initial?:V,velocity?:V
}
const tangent=(v:V,n:V)=>add(v,n,-dot(v,n))
/** Integrate in the inertial frame. The reaction is a signed acceleration
 * along the rod (rigid hardware can also transmit compression).
 * Mass scales the reaction, never the period of a free swing. */
export function suspend(input:Inputs){
  const {first,last,fps,substeps:n,length:L,drag,gravity}=input
  if(!(Number.isInteger(n)&&n>0&&Number.isInteger(last-first)&&last>first&&
    [first,last,fps,L,drag,gravity].every(Number.isFinite)&&fps>0&&L>0&&drag>=0&&gravity>0))
    throw Error('Use a finite interval, positive units and whole substeps')
  const dt=1/(fps*n),weight=mul(Y,-gravity)
  const count=n*(last-first)
  if(!Number.isSafeInteger(count)||!Number.isFinite(dt)||!(dt>0))
    throw Error('Time range out of bounds')
  const anchor=(t:number)=>{
    const p=input.anchor(t)
    if(!p.every(Number.isFinite))throw Error('Invalid anchor at '+t)
    return p
  }
  const rows:{axis:V,velocity:V,reaction:number}[]=[]
  let axis=norm(input.initial??mul(Y,-1)),velocity=tangent(input.velocity??O,axis)
  let previous=anchor(first-1/n),p=anchor(first)
  for(let i=0;i<=count;i++){
    const next=anchor(first+(i+1)/n)
    const acc=mul(add(sub(next,p),sub(previous,p)),1/(dt*dt))
    const field=sub(weight,acc)
    const reaction=dot(field,axis)+L*dot(velocity,velocity)
    rows.push({axis,velocity,reaction})
    // Update on the tangent plane, advance on the sphere and parallel
    // transport the angular velocity. This avoids a creeping string length.
    const v=mul(add(velocity,tangent(field,axis),dt/L),Math.exp(-dt*drag))
    const speed=length(v),theta=speed*dt
    const u=speed?mul(v,1/speed):O
    const c=Math.cos(theta),s=Math.sin(theta)
    velocity=mul(add(mul(u,c),axis,-s),speed)
    axis=norm(add(mul(axis,c),u,s))
    previous=p;p=next
  }
  return (t:number)=>{
    if(!(t>=first&&t<=last))throw Error('Swing outside its integration interval')
    const u=(t-first)*n,i=Math.min(count-1,Math.floor(u)),k=u-i
    const a=rows[i]!,b=rows[i+1]!
    const axis=norm(mix(a.axis,b.axis,k)),velocity=tangent(mix(a.velocity,b.velocity,k),axis)
    const reaction=a.reaction+(b.reaction-a.reaction)*k
    return {axis,velocity,reaction,end:add(anchor(t),axis,L)}
  }
}
/** A bail pivots about the grip. A universal joint below the bail
 * carries the lantern itself. Limit the bail at its brass stops. */
export function hanger(handle:Basis,axis:V,limit=21){
  if(!Number.isFinite(limit)||limit<0||limit>180)throw Error('Check the bearing stops')
  const y=mul(norm(axis),-1)
  const a=clamp(Math.atan2(dot(y,handle.z),dot(y,handle.y))/rad,-limit,limit)*rad
  const up=add(mul(handle.y,Math.cos(a)),handle.z,Math.sin(a))
  const bail={x:handle.x,y:up,z:cross(handle.x,up)}
  const x=perpendicular(y,handle.x)
  return {bail,cage:{x,y,z:cross(x,y)},tilt:a/rad}
}
