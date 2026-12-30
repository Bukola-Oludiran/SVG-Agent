/** Infer the cervical chain from a sparse pose, or use an authored bend.
 * Coordinates are in the rig, before any camera or costume. Three links
 * are controls of the MakeHuman default rig, not a vertebra count. */
import {X,Y,Z,O,type V,add,sub,mul,mix,dot,cross,length,dist,turn,rotate,clamp} from '../space'
import {safe,type LifeCues} from './cues'
import type {Basis,Stage} from './model'
import {neckBind,neckTopology,neckDrivers,markers} from './neck-bind'
import {bindShape,drivers,type Points} from './bind'
import {apply,between,frame,mapBasis,transform,transforms,transport,type Motion} from './surface'
import {linkTurn,basisAngles} from './neck-turn'
import fit from './neck-motion.json' with {type:'json'}

const vector=(p:Points,a:string,b:string)=>sub(p[b]!,p[a]!)
const axes=(p:Points,base:string,tip:string,pair:string)=>
  frame(vector(p,'right'+pair,'left'+pair),vector(p,base,tip))
const align=(a:Points,b:Points,i:string,j:string,h:string)=>between(axes(a,i,j,h),axes(b,i,j,h))
const local=(m:Basis,u:V):V=>[dot(m.x,u),dot(m.y,u),dot(m.z,u)]
const withOrigin=(R:Basis,a:V,b:V):Motion=>({...R,offset:sub(b,apply(R,a))})
const sum=(p:V[])=>p.reduce((u,t)=>add(u,t),O)
const joint=['neck','lower','upper','head']
const names=['neck01','neck02','neck03']
function log(m:Basis):V{
  const v:V=[m.y[2]-m.z[1],m.z[0]-m.x[2],m.x[1]-m.y[0]]
  const d=length(v),c=clamp((m.x[0]+m.y[1]+m.z[2]-1)*.5,-1,1)
  if(d>1e-8)return mul(v,Math.atan2(.5*d,c)/d)
  if(c>0)return O
  // At a half turn the antisymmetric part vanishes. Use the longest
  // column of R+I to obtain a deterministic axis.
  const a=[add(m.x,X),add(m.y,Y),add(m.z,Z)].sort((u,t)=>length(t)-length(u))[0]!
  return mul(safe(a),Math.PI)
}
function guess(chest:Basis,head:Basis,before:V,after:V){
  const angle=log(mapBasis(u=>local(chest,apply(head,u))))
  const d=mul(sub(local(chest,after),before),1/Math.max(.08,length(before)))
  // The fit covers typical human bends. Keep stylized input from
  // generating a many-turn prediction in the quadratic terms.
  const signal=[...mul(angle,1.72/Math.max(1.72,length(angle))),...mul(d,1/Math.max(1,length(d)))]
  const x=signal.slice(0,fit.features==='head'?3:6)
  if(fit.features==='quadratic'){
    for(let i=0;i<6;i++)for(let j=i;j<6;j++)x.push(signal[i]!*signal[j]!)
  }
  const u=fit.coefficients[0]!.map((_,j)=>x.reduce((s,t,i)=>s+t*fit.coefficients[i]![j]!,0))
  // Two endpoint tests resolve common ambiguous cases. A stationary
  // chord can carry a skull-only nod. A rigid chord takes the whole turn.
  const weight=(a:V,k:number)=>k?Math.exp(-((dist(after,a)/Math.max(.08,length(before))/k)**2)):0
  const still=weight(before,fit.stationary)
  const follow=apply(head,before)
  const whole=weight(follow,fit.rigid)
  const expected=(local(chest,follow)[0]-before[0])/Math.max(.08,length(before))
  const ratio=clamp((expected*d[0]+.0025)/(expected*expected+.0025))
  return names.map((_,j)=>{
    const raw=u.slice(3*j,3*j+3) as V
    const yaw=angle[1]*fit.twist[j]!
    raw[1]+=fit.bias*(yaw-raw[1])
    raw[1]*=1-fit.damping*(1-ratio)
    const a=mul(mix(raw,angle,whole),1-still)
    const d=length(a)
    return d<1e-9?chest:mapBasis(p=>apply(chest,turn(p,a,Math.min(1.95,d)*180/Math.PI)))
  })
}
/** Match both observed endpoints, favoring a change in direction over a
 * change in length. Unlike a fixed-pole IK solve, the solution is continuous
 * when the neck straightens. Shape uncertainty can change the measured span. */
function close(steps:V[],span:V,axial:number){
  const gap=sub(span,sum(steps))
  const directions=steps.map(a=>safe(a)),sizes=steps.map(length)
  const response=(i:number,u:V)=>{
    const axis=directions[i]!
    return mul(add(u,axis,(axial-1)*dot(u,axis)),sizes[i]!)
  }
  const block=mapBasis(p=>sum(steps.map((_,i)=>response(i,p))))
  const {x,y,z}=block
  const w=mul([dot(gap,cross(y,z)),dot(gap,cross(z,x)),dot(gap,cross(x,y))],
    1/Math.max(1e-12,dot(x,cross(y,z))))
  return steps.map((p,i)=>add(p,response(i,w)))
}
export function neckChain(pose:LifeCues){
  const rest=neckBind(pose),r=rest.points,p=pose.points
  const chest=align(r,p,'chest','neck','Collar')
  const head=align(r,p,'head','top','Eye')
  const a=joint.map(k=>r[k]!),b=pose.neckLinks
  const ref=names.map((_,i)=>sub(a[i+1]!,a[i]!))
  const base=p.neck!,seat=p.head!
  let chain:V[],rotations:Basis[]
  if(b){
    chain=[base,b.lower,b.upper,seat]
    rotations=ref.map((u,i)=>between(frame(X,u),frame(b.across[i]!,sub(chain[i+1]!,chain[i]!))))
  }else{
    const span=sub(seat,base)
    const rot=guess(chest,head,sub(a[3]!,a[0]!),span)
    const preferred=ref.map((u,i)=>apply(rot[i]!,u))
    const delta=close(preferred,span,.20)
    const lower=add(base,delta[0]!)
    chain=[base,lower,add(lower,delta[1]!),seat]
    rotations=ref.map((u,i)=>transport(rot[i]!,u,sub(chain[i+1]!,chain[i]!)))
  }
  const lengths=ref.map((_,i)=>dist(chain[i]!,chain[i+1]!))
  const links=Object.fromEntries(names.map((name,i)=>[name,withOrigin(rotations[i]!,a[i]!,chain[i]!) ])) as Record<string,Motion>
  const skull=withOrigin(head,r.head!,seat)
  const hinge=transform(skull,r.jaw!)
  const jaw=withOrigin(transport(head,vector(r,'jaw','chin'),sub(p.chin!,hinge)),r.jaw!,hinge)
  return {rest,chest,head,links,skull,jaw,hinge,chain,rotations,lengths,bindLengths:ref.map(length),authored:!!b}
}
export type NeckChain=ReturnType<typeof neckChain>

/** Recover a local neck request for a head that has already been
 * directed. Read only orientation from the target. In particular, do
 * not drive the new pivot back to the location in the old drawing. */
export function neckTurnTo(source:LifeCues,target:LifeCues):V{
  const chest=align(neckBind(source).points,source.points,'chest','neck','Collar')
  const delta=align(source.points,target.points,'head','top','Eye')
  return basisAngles(mapBasis(u=>local(chest,apply(delta,apply(chest,u)))))
}

/** A distributed move in chest coordinates. The head receives the full
 * turn, with separate measured fractions for pitch, yaw and roll below it.
 * Apply this to a private copy so the original cue card stays immutable. */
export function turnNeck(copy:LifeCues,degrees:V){
  if(length(degrees)<1e-10)return
  const p=copy.points
  const {chest,chain,rotations}=neckChain(copy)
  const spin=(u:V,amount:V)=>apply(chest,rotate(local(chest,u),amount))
  const points=[p.neck!]
  const across=rotations.map((_,i)=>{
    const amount=linkTurn(degrees,i)
    points.push(add(points[i]!,spin(sub(chain[i+1]!,chain[i]!),amount)))
    return spin(rotations[i]!.x,amount)
  }) as [V,V,V]
  for(const k of ['chin','top','leftEye','rightEye']){
    p[k]=add(points[3]!,spin(sub(p[k]!,p.head!),degrees))
  }
  p.head=points[3]!
  copy.neckLinks={lower:points[1]!,upper:points[2]!,across}
}

/** Evaluate the full shared surface, including vertices where a neck
 * bone contributes to the jaw or nape without ever being the strongest. */
function build(v:Stage){
  const solved=neckChain(v.job.pose)
  const {rest,links,skull,jaw,chain,chest}=solved
  const base=bindShape(v.job.pose).points
  const r:Points=Object.fromEntries(Object.keys(base).map(k=>[k,sub(base[k]!,base.neck!)]))
  Object.assign(r,rest.points)
  const legacy=transforms(r,v.joints)
  const old=neckDrivers.map(name=>legacy[drivers.indexOf(name)]!)
  const map:Record<string,Motion>={...links,head:skull,jaw,
    spine01:withOrigin(chest,r.neck!,chain[0]!)}
  const motion=neckDrivers.map((name,i)=>map[name]??old[i]!)
  const {drivers:data,faces}=neckTopology()
  const deform=(ms:Motion[])=>rest.xyz.map((u,i)=>{
    let x=0,y=0,z=0
    for(let j=i*16;j<i*16+8;j++){
      const w=data[j+8]!/255
      if(!w)continue
      const M=ms[data[j]!]!
      const [a,b,c]=transform(M,u)
      x+=a*w;y+=b*w;z+=c*w
    }
    return [x,y,z] as V
  })
  const xyz=deform(motion)
  const landmarks=Object.fromEntries(Object.entries(markers).map(([k,i])=>[k,xyz[i]!])) as Record<keyof typeof markers,V>
  return {...solved,xyz,faces,landmarks,motion,legacy:()=>deform(old)}
}
export type NeckSurface=ReturnType<typeof build>
const saved=new WeakMap<Stage,NeckSurface>()
export function neckSurface(v:Stage){
  const found=saved.get(v)
  if(found)return found
  const model=build(v)
  saved.set(v,model)
  return model
}
