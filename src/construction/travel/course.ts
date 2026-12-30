/** One set in head lengths. The path coordinate is arc length on the
 * centre line. All contacts, even on the outside of a bend, have fixed
 * world positions. Local elevation is measured up from each mark. */
import {type V,type P,rad,add,sub,turn,dot,norm,Y,clamp,cross} from '../space'
import {camera} from '../life/model'

export const wrapAngle=(a:number)=>a-360*Math.floor((a+180)/360)
export function placement(p:V,yaw:number){
  if(![...p,yaw].every(Number.isFinite))throw Error('Use a finite position and heading')
  const vector=(v:V)=>turn(v,Y,yaw)
  const world=(v:V)=>add(p,vector(v))
  const local=(v:V)=>turn(sub(v,p),Y,-yaw)
  return {p,yaw,world,local,vector}
}
export type Placement=ReturnType<typeof placement>
export type Path=(distance:number,lane?:number,height?:number)=>Placement
export function bend(radius=Infinity,initial=0):Path{
  if(!(Math.abs(radius)>0&&Number.isFinite(initial)))throw Error('A route needs a nonzero radius and a heading')
  return (s,x=0,h=0)=>{
    const a=s/radius
    const v:V=Number.isFinite(radius)?
      [2*radius*Math.sin(a/2)**2+x*Math.cos(a),h,(radius-x)*Math.sin(a)]:[x,h,s]
    return placement(turn(v,Y,initial),initial+a/rad)
  }
}
/** Perspective set and a local, shear-free view for each ink plate.
 * Perspective controls the position, heading, elevation, scale and roll
 * at the given pivot. Do not distort a skull to fit a tilted billboard. */
export function tracking(aim:V,azimuth:number,elevation:number,distance:number,width:number,roll=0){
  if(![...aim,azimuth,elevation,distance,width,roll].every(Number.isFinite)||
     !(distance>0&&width>0&&Math.abs(elevation)<89))throw Error('Check the camera distance, angle and gate')
  const base=camera(azimuth,elevation)
  const x=turn(base.x,base.eye,roll),y=turn(base.y,base.eye,roll),eye=base.eye
  const at=add(aim,eye,distance),focal=1920*distance/width
  const depth=(v:V)=>dot(sub(at,v),eye)
  const screen=(v:V):P=>{
    const d=sub(v,aim),k=focal/Math.max(.05,depth(v))
    return [960+dot(d,x)*k,540-dot(d,y)*k]
  }
  const plate=(place:Placement,pivot:V=[0,3.9,0])=>{
    const p=place.world(pivot),d=norm(sub(at,p))
    if(!(depth(p)>.05))throw Error('Place the drawing in front of the camera')
    const a=Math.atan2(d[0],d[2])/rad,e=Math.asin(clamp(d[1],-1,1))/rad
    const localYaw=wrapAngle(a-place.yaw)
    const view=camera(localYaw,e),right=place.vector(view.x)
    const tilt=Math.atan2(-dot(right,y),dot(right,x))
    const [cx,cy]=screen(p),[u,v]=view.pt(pivot),scale=focal/depth(p)/100
    const A=Math.cos(tilt)*scale,B=Math.sin(tilt)*scale
    const affine=([i,j]:P):P=>[cx+(i-u)*A-(j-v)*B,cy+(i-u)*B+(j-v)*A]
    const flat=(p:V)=>affine(view.pt(p))
    // Interpolate at individual vertices, before hidden-line removal.
    // Exact floor projection through the boot, then taper the correction
    // to zero below the rib cage. Retain the local portrait lens above it.
    function fit(v:V):V{
      if(v[1]>=4.28)return v
      const f=clamp((4.28-v[1])/2.99),beta=f*f*(3-2*f)
      const [x,y]=screen(place.world(v)),[i,j]=flat(v)
      const h=(x-i)*beta/(100*scale*scale),k=(y-j)*beta/(100*scale*scale)
      return add(add(v,view.x,A*h+B*k),view.y,B*h-A*k)
    }
    const project=(p:V)=>flat(fit(p))
    const transform='matrix('+[A,B,-B,A,...affine([0,0])].map(t=>t.toFixed(8)).join(' ')+')'
    return {azimuth:localYaw,elevation:e,transform,view,affine,flat,fit,project,scale}
  }
  return {aim,at,x,y,eye,depth,screen,plate,focal,width,distance,azimuth,elevation,roll}
}
export type Camera=ReturnType<typeof tracking>
export type Plate=ReturnType<Camera['plate']>

/** Describe a world camera in the axes of a moving carriage. Preserve
 * the gate, optical centre, roll and parallax. A scaled or skewed basis
 * would break the agreement between the set and the soles. */
export function onPlatform(c:Camera,origin:V,basis:readonly [V,V,V]){
  const [i,j,k]=basis
  const eps=1e-7
  if(!basis.flat().every(Number.isFinite)||Math.abs(dot(i,cross(j,k))-1)>eps||
    basis.some((v,a)=>basis.some((u,b)=>Math.abs(dot(v,u)-Number(a===b))>eps)))
    throw Error('Use right-handed orthonormal deck axes')
  const local=(v:V):V=>[dot(v,i),dot(v,j),dot(v,k)]
  const e=local(c.eye),x=local(c.x)
  const az=Math.atan2(e[0],e[2])/rad,el=Math.asin(clamp(e[1],-1,1))/rad
  const b=camera(az,el)
  const bank=Math.atan2(dot(x,b.y),dot(x,b.x))/rad
  return tracking(local(sub(c.aim,origin)),az,el,c.distance,c.width,bank)
}
