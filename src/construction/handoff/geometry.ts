/** Construction in head lengths. Each surface is a loft of real sections.
 * The same triangles feed the contact checks, ink, colour and light. */
import {type V,add,mul,rad,norm,cross,turn,range,mix,tau,perpendicular,X,Y,Z,O,rotate,dot,sub,clamp} from '../space'
import {type Basis,move} from '../life/model'
import {ring} from '../forms'
export type Place=(point:V)=>V
export const unit:Basis={x:X,y:Y,z:Z}
export const change=(b:Basis,f:Place):Basis=>({x:f(b.x),y:f(b.y),z:f(b.z)})
export const apply=(b:Basis,v:V)=>move(O,b,...v)
export const reverse=(b:Basis,v:V):V=>[dot(b.x,v),dot(b.y,v),dot(b.z,v)]
export const spin=(rotation:V)=>change(unit,p=>rotate(p,rotation))
export function axes(yaw:number,lift:number,bank:number){
  const a=yaw*rad,b=lift*rad
  const y:V=[Math.cos(a)*Math.cos(b),Math.sin(b),Math.sin(a)*Math.cos(b)]
  const z=turn([-Math.cos(a)*Math.sin(b),Math.cos(b),-Math.sin(a)*Math.sin(b)],y,bank)
  return {x:cross(y,z),y,z}
}
export enum Pigment{
 Empty,Skin,Glove,Gold,Patina,Gem,Milk,Cuff,Leather,Edge,Dark,Velvet,Lining,Pearl,Nail,Groove,GoldLight,GlovePanel,Binding,Cloth,LeatherGold
}
export type Surface={name:string,owner:import('../life/company').PlayerId|'key',material:Pigment,rows:V[][],cycle?:boolean,open?:boolean,
  bands?:Pigment[],ink?:boolean}
export type Line={points:V[],width:number,colour:string}
export type Drawing={surfaces:Surface[],lines:Line[]}
export function travel(q:Drawing,at:Place):Drawing{
  return {surfaces:q.surfaces.map(s=>({...s,rows:s.rows.map(r=>r.map(at))})),
    lines:q.lines.map(t=>({...t,points:t.points.map(at)}))}
}
export function loft(s:Surface){
  const {rows,open,cycle}=s
  const xyz=rows.flat(),faces:number[]=[],parts:number[]=[]
  const m=rows[0]!.length
  for(let j=0;j<rows.length-(cycle?0:1);j++){
    if(rows[j]!.length!==m)throw Error('Unequal sections in '+s.name)
    for(let i=0;i<m-(open?1:0);i++){
      const a=j*m+i,b=j*m+(i+1)%m,c=(a+m)%xyz.length,d=(b+m)%xyz.length
      faces.push(a,b,d,a,d,c)
      parts.push(j,j)
    }
  }
  if(!cycle&&!open)for(const j of [0,rows.length-1]){
    const k=xyz.push(rows[j]!.reduce((t,p)=>add(t,p,1/m),O))-1
    for(let i=0;i<m;i++){
      const a=j*m+i,b=j*m+(i+1)%m
      if(!j)faces.push(b,a,k)
      else faces.push(a,b,k)
      parts.push(Math.max(0,j-1))
    }
  }
  return {xyz,faces,parts}
}
export function pipe(path:V[],r:number,prefer:V=Z,n=10,cycle=false){
  let ref=prefer
  return path.map((p,i)=>{
    const a=path[i-1]??(cycle?path.at(-1)!:p),b=path[i+1]??(cycle?path[0]!:p)
    const y=norm(sub(b,a))
    const x=ref=perpendicular(y,ref)
    return ring(p,mul(x,r),mul(cross(y,x),r),n)
  })
}
export const loop=(r:number,h:number,n=44)=>range(n,i=>[r*Math.cos(tau*i/n),r*Math.sin(tau*i/n),h] as V)
export function at(rows:V[][],u:number,v:number){
  const n=rows[0]!.length
  const j=clamp(Math.floor(u),0,rows.length-2)
  const x=n*(v-Math.floor(v)),i=Math.floor(x)%n
  const p=(a:number)=>mix(rows[a]![i]!,rows[a]![(i+1)%n]!,x-Math.floor(x))
  return mix(p(j),p(j+1),u-j)
}
