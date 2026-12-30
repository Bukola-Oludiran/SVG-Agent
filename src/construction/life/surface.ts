/** Reconstruct the moving figure from the sparse drawing cues. Only
 * transforms depend on the action. No camera, frame name or body ID
 * enters the unposed shape or the skin weights. */
import {type V,X,Y,Z,add,sub,cross,dot,mix,length,clamp,perpendicular,mul,turn} from '../space'
import {sides,safe,type LifeCues} from './cues'
import type {Basis,Stage} from './model'
import {bindShape,drivers,topology,type Points} from './bind'

const vector=(p:Points,a:string,b:string)=>sub(p[b]!,p[a]!)
const across=(p:Points,n:string)=>vector(p,'right'+n,'left'+n)
export function frame(x:V,y:V):Basis{
  const v=safe(y),u=perpendicular(v,x)
  return {x:u,y:v,z:cross(u,v)}
}
export function apply(m:Basis,p:V):V{
  return add(add(mul(m.x,p[0]),m.y,p[1]),m.z,p[2])
}
export function mapBasis(fn:(p:V)=>V):Basis{
  return {x:fn(X),y:fn(Y),z:fn(Z)}
}
export function between(a:Basis,b:Basis){
  return mapBasis(p=>apply(b,[dot(p,a.x),dot(p,a.y),dot(p,a.z)]))
}
function align(a:Points,b:Points,fn:(p:Points)=>Basis){
  return between(fn(a),fn(b))
}
export function transport(parent:Basis,before:V,after:V):Basis{
  const a=apply(parent,safe(before)),b=safe(after,a)
  const axis=cross(a,b),r=length(axis),c=clamp(dot(a,b),-1,1)
  if(r<1e-8&&c>0)return parent
  const pole=r<1e-8?perpendicular(a,parent.z):mul(axis,1/r)
  const angle=Math.atan2(r,c)*180/Math.PI
  return mapBasis(p=>turn(apply(parent,p),pole,angle))
}
function twist(frame:Basis,axis:V,rest:V,current:V,fraction:number,limit=false){
  const normal=safe(axis)
  const a=perpendicular(normal,apply(frame,rest)),b=perpendicular(normal,current)
  const sin=dot(normal,cross(a,b)),cos=dot(a,b)
  // Suppress the half-turn branch cut when an elbow or wrist passes
  // through a straight pose. The pole can be unreliable in this case.
  const phi=limit?sin*(1+.36*(1-cos)):Math.atan2(sin,cos)
  return mapBasis(p=>turn(apply(frame,p),normal,phi*fraction*180/Math.PI))
}
const thorax=(p:Points)=>frame(across(p,'Collar'),vector(p,'chest','neck'))
export function chestFrame(pose:LifeCues){
  // Remove the inclination of the spine in the rest pose. Either arm
  // can now move without rotating the entire chest or the opposite seam.
  return align(bindShape(pose).points,pose.points,thorax)
}
export type Motion=Basis&{offset:V}
export function transform(m:Motion,p:V){
  return add(m.offset,apply(m,p))
}
export function transforms(r:Points,p:Points,rolls:readonly number[]=[.48,.81,.49,.81]){
  const map:Record<string,Motion>={}
  function bone(key:string,rot:Basis,anchor:string){
    map[key]={...rot,offset:sub(p[anchor]!,apply(rot,r[anchor]!))}
  }
  const aim=(parent:Basis,a:string,b:string)=>transport(parent,vector(r,a,b),vector(p,a,b))
  const chest=align(r,p,thorax)
  const head=align(r,p,u=>frame(across(u,'Eye'),vector(u,'head','top')))
  const body=(a:string,b:string,t:number)=>align(r,p,u=>
    frame(mix(safe(across(u,'Hip')),safe(across(u,'Collar')),t),vector(u,a,b)))
  const hip=body('base','waist',0)
  bone('spine05',hip,'base')
  bone('spine04',hip,'waist')
  bone('spine03',body('waist','spine',.45),'waist')
  const ribs=body('spine','chest',.77)
  bone('spine02',ribs,'spine')
  bone('spine01',chest,'chest')
  const neck=(t:number)=>align(r,p,u=>
    frame(mix(safe(across(u,'Collar')),safe(across(u,'Eye')),t),vector(u,'neck','head')))
  bone('neck01',neck(.27),'neck')
  bone('neck02',neck(.55),'neck')
  bone('neck03',neck(.82),'head')
  bone('head',head,'head')
  bone('jaw',head,'head')
  for(const side of sides){
    const s=side==='left'?'.L':'.R'
    const a=side+'Collar',b=side+'Scapula',c=side+'Shoulder',e=side+'Elbow',w=side+'Wrist'
    // Scapula is the intermediate landmark of this particular rig.
    // It is neither the whole blade nor the head of the humerus.
    const clavicle=aim(chest,a,b),shoulder=aim(clavicle,b,c)
    bone('breast'+s,ribs,'chest')
    bone('clavicle'+s,clavicle,a)
    bone('shoulder01'+s,shoulder,b)
    const swing=aim(shoulder,c,e)
    const upper=vector(p,c,e),lower=vector(p,e,w)
    // Blend in the bend plane only while it is well conditioned.
    const flex=length(cross(safe(upper),safe(lower)))
    const roll=(angle:number)=>twist(swing,upper,vector(r,e,w),lower,angle*flex*flex,true)
    bone('upperarm01'+s,roll(rolls[0]!),c)
    const elbow=roll(rolls[1]!)
    bone('upperarm02'+s,elbow,e)
    const fore=aim(elbow,e,w)
    const edge=(u:Points)=>vector(u,side+'Index',side+'Pinky')
    const rollFore=(f:number)=>twist(fore,lower,edge(r),edge(p),f,true)
    bone('lowerarm01'+s,rollFore(rolls[2]!),e)
    bone('lowerarm02'+s,rollFore(rolls[3]!),w)
    const hand=align(r,p,u=>frame(edge(u),vector(u,w,side+'Middle')))
    for(const name of ['wrist','finger1-1','metacarpal2','metacarpal3','metacarpal4'])bone(name+s,hand,w)
    const h=side+'Hip',k=side+'Knee',f=side+'Ankle'
    const half=aim(hip,'base',h)
    bone('pelvis'+s,half,'base')
    const thigh=aim(half,h,k),shin=aim(thigh,k,f)
    const to=(u:Points)=>vector(u,f,side+'Toe')
    const foot=align(r,p,u=>frame(vector(u,side+'Little',side+'Big'),to(u)))
    const tibia=twist(shin,vector(p,k,f),to(r),to(p),.67)
    const femur=twist(thigh,vector(p,h,k),to(r),apply(tibia,to(r)),.38)
    bone('upperleg01'+s,thigh,h)
    bone('upperleg02'+s,femur,k)
    bone('lowerleg01'+s,tibia,k)
    bone('lowerleg02'+s,tibia,f)
    bone('foot'+s,foot,f)
  }
  return drivers.map(key=>map[key]!)
}

export function deform(xyz:V[],motions:Motion[],rigid=false){
  const data=topology().drivers
  return xyz.map(([a,b,c],i):V=>{
    let x=0,y=0,z=0
    for(let j=i*8;j<i*8+(rigid?1:4);j++){
      const w=rigid?1:data[j+4]!/255
      if(!w)continue
      const m=motions[data[j]!]!
      x+=w*(m.x[0]*a+m.y[0]*b+m.z[0]*c+m.offset[0])
      y+=w*(m.x[1]*a+m.y[1]*b+m.z[1]*c+m.offset[1])
      z+=w*(m.x[2]*a+m.y[2]*b+m.z[2]*c+m.offset[2])
    }
    return [x,y,z]
  })
}
const instances=new WeakMap<Stage,ReturnType<typeof build>>()
function build(v:Stage){
  const rest=bindShape(v.job.pose)
  const motion=transforms(rest.points,v.joints)
  const xyz=deform(rest.xyz,motion)
  return {rest,motion,xyz,faces:topology().faces}
}
export function lifeSurface(v:Stage){
  const hit=instances.get(v)
  if(hit)return hit
  const shape=build(v)
  instances.set(v,shape)
  return shape
}
export type LifeSurface=ReturnType<typeof lifeSurface>
