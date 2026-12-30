/** A local model for a broad swimming body. Coordinates are in drawing
 * units. X points toward the snout, Y toward the belly, Z to the near fin.
 * Each vertebra is a rigid link. A wave reaches the next one a little later.
 * Fit both walls, both flukes and the last tail ring to those same links. */
import {type V,type P,add,mul,mix,dist,clamp,turn,cross,norm,X,Y,Z,lerp,rad,tau} from '../space'

import {cue} from '../winding/timing'

export const bell:V=[65,-9,158],eye:V=[441,5,130],vent:V=[347,-133,15]
export const length=36.5,count=10
export type Swim={time:number,pitch:number,yaw:number,roll:number,wake:number,flex?:number}
type Ring={p:V,f:V,u:V,b:V,width:number,radius:number}
export function backbone(m:Swim){
  const rings:Ring[]=[],base:V=[-274,5,0]
  let p=base
  const h=m.time,w=m.wake
  const phase=(h-810)/139*tau,swim=(m.flex??1)*w
  const r=[111,96,80,65,54,46,37,32,29,26,22]
  for(let i=0;i<=count;i++){
    const k=i/count
    const swing=phase-k*1.89
    const tailLift=cue(h,[1,0],[787,0],[838,-9],[893,12],[937,-4],[997,8],[1050,-4],[1080,4])
    const angle=4+44*k+(.26+k)*tailLift+(2.7+swim*17)*Math.sin(swing)*(.33+.96*k)
    const lateral=-3+.6*k+4.24*swim*Math.cos(swing)
    const f=turn(turn(X,Z,angle),Y,lateral)
    const b=turn(norm(cross(f,Y)),f,-7-18*k+swim*(3+19*k)*Math.cos(swing-.4))
    const u=cross(b,f)
    rings.push({p,f,u,b,width:r[i]!*(.925+.102*k),radius:r[i]!})
    if(i<count)p=add(p,f,-length)
  }
  const at=(t:number)=>{
    const u=clamp(t)*count,i=Math.min(Math.floor(u),count-1)
    const a=rings[i]!,b=rings[i+1]!,v=u-i
    const f=norm(mix(a.f,b.f,v)),side=norm(cross(f,mix(a.u,b.u,v)))
    return {p:mix(a.p,b.p,v),f,b:side,u:cross(side,f),radius:lerp(a.radius,b.radius,v),width:lerp(a.width,b.width,v)}
  }
  const surface=(t:number,d:number)=>{
    const {p,u,b,radius,width}=at(t)
    return add(add(p,u,Math.cos(d*rad)*radius),b,Math.sin(d*rad)*width)
  }
  // A pair of lobes shares the central notch. The leading edge moves
  // first. The distal sweep and the flexible edge lag the caudal plate.
  const q=at(1),bank=turn(norm(cross(q.f,cross(Z,q.f))),q.f,-71+6*swim*Math.cos(phase-2.87))
  const root=turn(q.f,bank,11+10*swim*Math.sin(phase-2.76))
  function fluke(lobe:number,span:number,chord:number,ridge=0){
    const t=Math.abs(span)/255
    const bend=turn(bank,root,lobe*(6+t*(8+9*swim*Math.cos(phase-2.7-t*.817))))
    const normal=norm(cross(bend,root))
    const f=turn(root,bend,-lobe*6.5*t+swim*8*Math.sin(phase-2.77-t*.761))
    return add(add(add(q.p,bend,span*lobe),f,-chord),normal,ridge)
  }
  return {rings,at,surface,fluke,root:q.p,
    maxStretch:Math.max(...rings.slice(1).map((r,i)=>Math.abs(dist(r.p,rings[i]!.p)-length)))}
}
/** A flipper has an upper spar and six increasingly pliable elements.
 * Span, chord and relief are distinct controls. Both sides share a rhythm. */
export function flipper(m:Swim,side:1|-1){
  const u=(m.time-803)/148*tau+(side>0?0:.761)
  const r=m.wake*(m.flex??1)
  const base:V=side===1?[256,88,112]:[301,93,-105]
  const joint=[base],axes:V[]=[],across:V[]=[],normal:V[]=[]
  const dt=55
  for(let i=0;i<8;i++){
    const k=i/7,phase=u-.947*k
    const spread=(side===1?26:58)+9*Math.cos(phase+.1)*r
    const a=(side===1?52:111)-k*(side===1?31:43)+Math.sin(phase)*(2.36+30*r)
    const dir=turn(turn(mul(X,-1),Z,-a),Y,side*spread)
    const chord=turn(norm(cross(Z,dir)),dir,19*side-14*r*Math.cos(phase))
    axes.push(dir)
    across.push(chord)
    normal.push(cross(dir,chord))
    if(i<7)joint.push(add(joint[i]!,dir,dt))
  }
  const point=(s:number,y:number,z=0)=>{
    const j=clamp(Math.floor(s/dt),0,6)
    const t=s/dt-j
    return add(add(mix(joint[j]!,joint[j+1]!,t),norm(mix(across[j]!,across[j+1]!,clamp(t))),y),
      norm(mix(normal[j]!,normal[j+1]!,clamp(t))),z)
  }
  return {base,axes,point,joint,maxStretch:Math.max(...joint.slice(1).map((q,i)=>Math.abs(dist(q,joint[i]!)-dt)))}
}
/** One camera for a moving rigid city, the plates and the living eye.
 * The paired axes also locate the tips of the hands in that view. */
export function profile(m:Swim){
  const {pitch,yaw,roll}=m
  const orient=(p:V)=>turn(turn(turn(p,X,roll),Y,-yaw),Z,pitch)
  const x=orient(X),y=orient(Y),z=orient(Z)
  const vector=([a,b,c]:V):V=>add(add(mul(x,a),y,b),z,c)
  const eye:V=[x[2],y[2],z[2]]
  const pt=(p:V):P=>{const a=vector(p);return [a[0],a[1]]}
  const uv=(a:V,u=X,v=Y)=>{const b=pt(a),c=pt(u),d=pt(v)
    return {p:b,matrix:[...c,...d,...b],at:(x:number,y:number):P=>[b[0]+x*c[0]+y*d[0],b[1]+x*c[1]+y*d[1]]}}
  const tangent=(along:V)=>norm(cross(eye,along))
  return {eye,pt,uv,vector,tangent}
}
export type Profile=ReturnType<typeof profile>
export const handPoint=(angle:number,r:number,d=21):V=>add(bell,[r*Math.sin(angle*rad),-r*Math.cos(angle*rad),d])
