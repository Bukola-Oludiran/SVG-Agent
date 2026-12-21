/** An inexpensive 3D envelope for comparing single-figure views. All
 * distances are in world units. Only the final comparison uses page units. */
import {type Figure,figurePose,sides} from './pose'
import {type V,type P,type Camera,frame,dist,norm,mix,add,dot,sub,clamp,rotate,Z,camera,rad,distance2} from './space'
import {handSkeleton} from './extremities'
import {handFrame} from './volume-read'
export interface Ball {at:V;r:number;region:string}
export function figureEnvelope(s:Figure){
 if(s.mount)throw Error('Place an independent actor before choosing its lens.')
 const p=figurePose(s),m=frame(s.at,s.rotate,s.scale)
 const at=m.point,j=(name:string)=>at(p.joints[name]!)
 const points:Ball[]=[]
 const put=(q:V,r:number,region:string)=>points.push({at:at(q),r:s.scale*r,region})
 const line=(a:V,b:V,ra:number,rb:number,name:string,n=4)=>{
    for(let i=0;i<=n;i++)put(mix(a,b,i/n),ra+(rb-ra)*i/n,name)
 }
 const bone=(name:string)=>p.joints[name]!
 const skull=j('skull'),eye=at(p.head.point([0,.025,.372]))
 const core=j('pelvis'),chest=j('ribcage')
 const front=norm(m.vector(p.head.vector(Z)))
 const ratio=s.build*(.65+.35*s.heads/7.5)
 put(p.head.at,.512,'head')
 put(p.head.point([0,-.208,.162]),.366,'head')
 put(p.head.point([0,-.138,.482]),.139,'head')
 if(s.face.hair!=='none')put(p.head.point([0,.315,-.177]),.518,'hair')
 line(bone('leftShoulder'),bone('rightShoulder'),.31*ratio,.31*ratio,'trunk')
 line(bone('pelvis'),bone('ribcage'),.421*ratio,.568*ratio,'trunk')
 const width=s.shoulders*.244
 line(p.chest.point([-width,0,.032]),p.chest.point([width,0,.032]),.489*ratio,.489*ratio,'trunk')
 line(bone('leftHip'),bone('rightHip'),.394*ratio,.394*ratio,'trunk')
 for(const k of sides){
   const {arm,leg}=p.limbs[k]
   line(arm.root,arm.joint,.267*ratio,.186*ratio,k+'Arm')
   line(arm.joint,arm.tip,.211*ratio,.126*ratio,k+'Arm')
   line(leg.root,leg.joint,.426*ratio,.236*ratio,k+'Thigh')
   line(leg.joint,leg.tip,.296*ratio,.161*ratio,k+'Shin')
   const hand=handFrame(s,p,k),name=k+'Hand'
   const style=hand.arm.hand
   if(style.touch||style.grasp)put(hand.point([0,.474,0]),s.handSize*.54,name)
   else{
      const handBones=handSkeleton({...style,color:s.color,side:k},undefined,true)
      put(hand.point([0,.278,0]),.242*s.handSize,name)
      for(const finger of [...handBones.fingers,handBones.thumb])for(const v of finger.joints)
          put(hand.point(v),s.handSize*.062,name)
   }
   const foot=frame(leg.tip,s[`${k}Leg`].foot,s.footSize)
   line(foot.point([0,-.061,-.11]),foot.point([0,-.088,.715]),.274*s.footSize,.269*s.footSize,k+'Foot')
   if(s.shoes?.height)put(mix(leg.tip,leg.joint,s.shoes.height),.429*Math.max(ratio,s.footSize),k+'Shin')
 }
 return {points,p,m,j,eye,skull,front,core,chest,body:s}
}
export type Envelope=ReturnType<typeof figureEnvelope>
export function sidePoint(s:Envelope,side:'left'|'right',leg:boolean){
 const end=s.p.limbs[side]
 if(leg)return s.m.point(add(end.leg.tip,rotate([0,-.153,.336],s.body[`${side}Leg`].foot),s.body.footSize))
 return s.m.point(handFrame(s.body,s.p,side).point([0,.454,.014]))
}
/** Exact tangent bounds of a sphere through a rectilinear lens, in
 * tangent-plane units. Return no candidate if a volume meets the eye. */
export function tangentBounds(lens:Camera,points:Ball[]){
 let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity,near=Infinity
 for(const q of points){
    const z=lens.depth(q.at)
    if(z<=q.r+.0001)return undefined
    near=Math.min(near,z-q.r)
    const delta=sub(q.at,lens.eye),x=dot(delta,lens.right),y=dot(delta,lens.up)
    const den=z*z-q.r*q.r
    const u=q.r*Math.sqrt(x*x+den),v=q.r*Math.sqrt(y*y+den)
    l=Math.min(l,(x*z-u)/den);r=Math.max(r,(x*z+u)/den)
    b=Math.min(b,(y*z-v)/den);t=Math.max(t,(y*z+v)/den)
 }
 return {l,r,b,t,near}
}
export function aimCamera(eye:V,target:V,roll=0){
 const axis=norm(sub(eye,target))
 const azimuth=Math.atan2(axis[0],axis[2])/rad
 const elevation=Math.asin(clamp(axis[1],-1,1))/rad
 return camera({target,azimuth,elevation,distance:dist(eye,target),projection:'perspective',roll,fov:90})
}
export function fitLens(lens:Camera,points:Ball[],space=.09){
 const br=tangentBounds(lens,points)
 if(!br)return undefined
 const q=.5*Math.max(br.r-br.l,br.t-br.b)/(1-space)
 const fov=2*Math.atan(q)/rad
 if(fov>115||fov<2)return undefined
 const shift:P=[-(br.l+br.r)*.5/q,-(br.b+br.t)*.5/q]
 const cam=camera({...lens.view,fov,shift})
 return {cam,near:br.near}
}
export function across(cam:Camera,a:V,r:number){
 return distance2(cam.plot(a),cam.plot(add(a,cam.right,r)))
}
export function projectedBox(cam:Camera,points:Ball[]){
 let l=Infinity,r=-Infinity,b=Infinity,t=-Infinity
 for(const s of points){
   const [x,y]=cam.plot(s.at),size=across(cam,s.at,s.r)
   l=Math.min(l,x-size);r=Math.max(r,x+size)
   b=Math.min(b,y-size);t=Math.max(t,y+size)
 }
 return {l,r,b,t,w:r-l,h:t-b,center:[(l+r)/2,(b+t)/2] as P}
}
