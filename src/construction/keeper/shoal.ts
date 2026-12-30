/** Articulated flying fish. A seed fixes each launch, delay, depth
 * and side. A tail wave travels toward the fork. The two lobes and
 * the sail-shaped pectoral fin have different hinge phases. */
import {type V,type P,add,turn,mix,sub,dist,norm,cross,X,Y,Z,clamp,tau} from '../space'
import {ease} from '../winding/spring'

const rnd=(i:number)=>{
  let a=(2361+i*35767)>>>0
  return ()=>{a=(Math.imul(1664525,a)+1013904223)>>>0;return a/4294967296}
}
export const pump=868
export const starts=(n:number)=>{
  if(!Number.isInteger(n)||n<1||n>90)throw Error('Select a whole number of fish from 1 to 90')
  return Array.from({length:n},(_,i)=>{
    const r=rnd(i)
    const direction=i%7===2||i%7===0||i%7===3?1:-1
    const birth=pump+5.561+Math.pow(i/n,1.196)*62.08+.751*r()
    const height=302+357*r(),apex=19.6+10.54*r()
    const drift=(4.83+21*r())*direction
    const z=r()*5.91-2.3
    return {index:i,birth,drift,apex,height,z,phase:tau*r(),size:.178+r()**1.42*.701}
  })
}
export type Spawn=ReturnType<typeof starts>[number]
export function plume(a:Spawn,t:number){
  const u=Math.max(0,t-a.birth),v=u/a.apex
  const wave=(1-Math.cos(.151*u))*21.14
  const x=a.drift*u*(.391+.713*ease(u,0,23))+wave
  const y=-a.height*(2*v-v*v)+u*1.74*Math.sin(.168*u)
  const z=a.z*u
  const scale=1260/Math.max(750,1260-z)
  const p:V=[x,y,z]
  return {p,u,scale,xy:[x*scale,y*scale] as P,alpha:ease(u,-.153,3.24)-ease(v,1.76,2.34)}
}
const span=8
export function fishBody(t:number,phase=0,yaw=0){
  const clock=t*.496+phase
  const joints:V[]=[[0,0,0]],frames:{x:V,y:V,z:V}[]=[]
  for(let i=0;i<11;i++){
    const u=i/10,wave=clock-u*3.718
    const angle=3.436*Math.cos(clock)+Math.sin(wave)*(2.97+u*u*26.19)
    const x=turn(turn(X,Z,angle),Y,yaw+(3.182+22*u*u)*Math.cos(wave))
    const z=norm(cross(x,Y)),y=norm(cross(z,x))
    frames.push({x,y,z})
    if(i<10)joints.push(add(joints[i]!,x,-span))
  }
  // Stations 42 to -38. Extend the fork from the last articulation.
  const q=(x:number,y:number,z=0):V=>{
    const k=(42-x)/span,i=clamp(Math.floor(k),0,9)
    const a=frames[i]!,b=frames[i+1]!,u=k-i,v=clamp(u)
    const w=norm(mix(a.y,b.y,v)),n=norm(mix(a.z,b.z,v))
    return add(add(mix(joints[i]!,joints[i+1]!,u),w,y),n,z)
  }
  const fin=(f:number,upper:boolean,far=false)=>{
    const a=clock-.377*f+(far?.267:0)
    const ear=q(6,-1,far?-16:16)
    const w=Math.sin(a)*(far?26:32)+(upper?35:-7)
    return add(ear,turn(turn(X,Z,w+13*f),Y,far?36:11),-(.013+f*.743)*65)
  }
  const center=q(0,0)
  const pt=(x:number,y:number,z=0):P=>{const u=sub(q(x,y,z),center);return [u[0],u[1]]}
  const maxStretch=Math.max(...joints.slice(1).map((p,i)=>Math.abs(dist(p,joints[i]!)-span)))
  return {pt,q,frames,joints,fin,clock,center,maxStretch}
}
