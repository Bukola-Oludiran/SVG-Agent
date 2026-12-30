/** A body and its local drawing coordinates. XYZ is in hundredths of one
 * head. A finish belongs to a surface, never to a view of the whole bird. */
import {type V,type P,X,Y,Z,add,turn,cross,sub,dot,tau} from '../space'
import type {Piece,View} from '../life/head-depth'

export type Form={origin:V,x:V,y:V,z:V}
export type Finish='color'|'flat'|'silhouette'|'lines'
export type FinishMap=(u:number,v:number,light:number)=>string
export type Paint={name:string,base:string,pattern?:FinishMap,weight?:number,tag?:string,probe?:P}
export type Skin={id:Paint,mesh:Piece}
export type Point={at:V,uv:P}
export type Surface=(s:number,t:number)=>Point
export type Face={surface:Surface,columns:number,rows:number}
export type Plot=(p:V)=>V
export const world:Form={origin:[0,0,0],x:X,y:Y,z:Z}

export function along(frame:Form,[i,j,k]:V){
  return add(add(add(frame.origin,frame.x,i),frame.y,j),frame.z,k)
}

export function place(frame:Form,offset:V):Form{
  return {...frame,origin:along(frame,offset)}
}

export function revolve(frame:Form,axis:V,angle:number):Form{
  const spin=(v:V)=>turn(v,axis,angle)
  return {origin:frame.origin,x:spin(frame.x),y:spin(frame.y),z:spin(frame.z)}
}

export function orient(view:View):Plot{
  return p=>[dot(view.x,p)*.01,dot(view.y,p)*.01,dot(view.z,p)*.01]
}

export function egg(frame:Form,radii:V,wrap=false):Face{
  const surface=(s:number,t:number):Point=>{
    const k=tau*(t-.5)*.5,y=Math.sin(k),r=Math.cos(k)
    const x=-Math.cos(s*tau)*r,z=Math.sin(s*tau)*r
    const at=along(frame,[radii[0]*x,radii[1]*y,radii[2]*z])
    const angle=tau*(.5-Math.abs(s-.5))
    return {at,uv:[wrap?angle:x,y]}
  }
  return {surface,columns:64,rows:36}
}

export function skin(plot:Plot,id:Paint,face:Face):Skin{
  const {columns:m,rows:n,surface}=face
  const length=(m+1)*(n+1)*3
  const pos=new Float32Array(length),normal=new Float32Array(length)
  for(let i=0;i<length;i+=3){
    const j=i/3,p=surface(j%(m+1)/m,Math.floor(j/(m+1))/n)
    pos.set(plot(p.at),i)
    normal.set(p.uv,i)
  }
  lightField(pos,normal,m)
  const indices=strips(m,n)
  const parts=new Uint16Array(indices.length/3)
  const surfaces=[{name:id.name,paint:id.base}]
  return {id,mesh:{pos,normal,surfaces,indices,parts,solid:indices.length}}
}

function strips(m:number,n:number){
  const indices=new Uint32Array(m*n*6)
  for(let i=0;i<m*n;i++){
    const a=3*(i+Math.floor(i/m)),b=a+3*(m+1)
    indices.set([a,b,a+3,a+3,b,b+3],6*i)
  }
  return indices
}

// The portrait rasterizer interpolates three fields. Carry the two paint
// coordinates and the local light value with the same weights as depth.
function lightField(pos:Float32Array,out:Float32Array,m:number){
  const stride=3*(m+1)
  const point=(i:number):V=>[pos[i]!,pos[i+1]!,pos[i+2]!]
  for(let i=0;i<pos.length;i+=3){
    const col=i%stride
    const u=sub(point(col===m*3?i:i+3),point(col?i-3:i))
    const v=sub(point(i+stride>=pos.length?i:i+stride),point(i<stride?i:i-stride))
    const [x,y,z]=cross(u,v)
    const bias=(z<0?-1:1)/Math.max(1e-10,Math.hypot(x,y,z))
    out[i+2]=(-.49*x+.71*y+.505*z)*bias
  }
}

/** Turn a radial profile around the local viewing axis. The first UV
 * coordinate follows the circumference and the second follows the profile. */
export function lathe(frame:Form,stations:P[],side:number):Face{
  const rows=stations.length-1
  const surface=(s:number,t:number):Point=>{
    const [r,z]=stations[Math.round(t*rows)]!
    const at=along(frame,[r*Math.cos(tau*s),r*Math.sin(tau*s),side*z])
    return {at,uv:[s,t*rows]}
  }
  return {surface,columns:60,rows}
}
