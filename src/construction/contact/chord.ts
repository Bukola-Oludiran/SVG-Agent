/** Refine a broad warning on moving cloth, skin or a prop.
 * During linear vertex motion every point in a triangle stays inside
 * the convex hull of its six endpoint vertices. A plane separating
 * two such hulls certifies the entire time interval. If necessary,
 * halve time for both triangles together. Uncertainty stays a fault. */
import {type V,sub,dot,cross,mix} from '../space'
import type {Place} from '../handoff/geometry'
import {type Box,type Solid,placeSolid} from './solids'

type Tri=[V,V,V]
type Patch=Box&{start:Tri,end:Tri}
type Node=Box&({leaves:Patch[]}|{a:Node,b:Node})
export type SurfacePose={segments:Solid[],world:Place}
export type ArmPose=SurfacePose
const eps=1e-8
function cover(list:Box[]):Box{
  const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity]
  for(const box of list)for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i]!,box.lo[i]!)
    hi[i]=Math.max(hi[i]!,box.hi[i]!)
  }
  return {lo,hi}
}
function gap(a:Box,b:Box){
  let far=0
  for(let j=0;j<3;j++)far=Math.max(far,a.lo[j]!-b.hi[j]!,b.lo[j]!-a.hi[j]!)
  return far
}
const patch=(start:Tri,end:Tri):Patch=>({start,end,...cover([...start,...end].map(p=>({lo:p,hi:p})))})
function build(list:Patch[]):Node{
  const box=cover(list)
  if(list.length<=8)return {...box,leaves:list}
  const spans=box.hi.map((q,i)=>q-box.lo[i]!),k=spans.indexOf(Math.max(...spans))
  list.sort((u,v)=>u.hi[k]!+u.lo[k]!-v.hi[k]!-v.lo[k]!)
  const j=list.length>>1
  return {...box,a:build(list.slice(0,j)),b:build(list.slice(j))}
}
function mesh(a:Solid,b:Solid){
  const p=a.mesh(),q=b.mesh()
  if(p.solid!==q.solid||p.pos.length!==q.pos.length||!p.solid)throw Error('Check moving topology '+a.id)
  const read=(i:number,j:number):V=>{
    if(p.indices[i]!==q.indices[i])throw Error('Check moving indices '+a.id)
    const at=p.indices[i]!,values=j?p.pos:q.pos
    if(at%3!==0||at+2>=values.length)throw Error('Missing moving vertex')
    return [values[at]!,values[at+1]!,values[at+2]!]
  }
  const faces:Patch[]=[]
  for(let i=0;i<p.solid;i+=3)faces.push(patch([read(i,1),read(i+1,1),read(i+2,1)],
    [read(i,0),read(i+1,0),read(i+2,0)]))
  return build(faces)
}
function moving(a:SurfacePose,b:SurfacePose){
  if(!a.segments.length||a.segments.length!==b.segments.length)throw Error('Missing moving surface geometry')
  return a.segments.map((p,i)=>{
    const q=b.segments[i]!
    if(p.side!==q.side||p.id!==q.id||p.tag!==q.tag)throw Error('Moving parts changed order')
    const start=placeSolid(p,a.world),end=placeSolid(q,b.world)
    let tree:Node|undefined
    return {id:p.id,...cover([start,end]),tree:()=>tree??=mesh(start,end)}
  })
}
function split(p:Patch){
  const mid=p.start.map((v,i)=>mix(v,p.end[i]!)) as Tri
  return [patch(p.start,mid),patch(mid,p.end)] as const
}
function plane(a:Patch,b:Patch){
  const one=[...a.start,...a.end],two=[...b.start,...b.end]
  function distance(n:V){
    const length=Math.hypot(...n)
    if(length<1e-14)return 0
    let l=Infinity,h=-Infinity,u=Infinity,v=-Infinity
    for(const p of one){const d=dot(p,n);l=Math.min(l,d);h=Math.max(h,d)}
    for(const p of two){const d=dot(p,n);u=Math.min(u,d);v=Math.max(v,d)}
    return Math.max(l-v,u-h)/length
  }
  const edges=([u,v,w]:Tri)=>[sub(v,u),sub(w,v),sub(u,w)] as const
  const p=edges(a.start),q=edges(b.start)
  const r=cross(p[0],p[1]),s=cross(q[0],q[1])
  for(const n of [r,s]){const d=distance(n);if(d>eps)return d}
  for(const i of p)for(const j of q){
    const d=distance(cross(i,j))
    if(d>eps)return d
  }
  // Coplanar triangles can also separate across an edge in their plane.
  for(const n of [r,s])for(const edge of [...p,...q]){
    const d=distance(cross(edge,n))
    if(d>eps)return d
  }
  return 0
}
export function certifyMotion(a:SurfacePose,b:SurfacePose,c:SurfacePose,d:SurfacePose){
  const left=moving(a,b),right=moving(c,d)
  let bound=Infinity,segments=0,triangles=0,splits=0
  function clear(n:number){
    if(!(n>eps))return false
    bound=Math.min(bound,n)
    return true
  }
  function proof(x:Patch,y:Patch,depth=0):boolean{
    if(clear(gap(x,y)))return true
    triangles++
    if(clear(plane(x,y)))return true
    if(depth===10)return false
    splits++
    const [l,r]=split(x),[u,v]=split(y)
    return proof(l,u,depth+1)&&proof(r,v,depth+1)
  }
  function visit(x:Node,y:Node):boolean{
    if(clear(gap(x,y)))return true
    if('a'in x)return visit(y,x.a)&&visit(y,x.b)
    if('a'in y)return visit(x,y.a)&&visit(x,y.b)
    for(const l of x.leaves)for(const r of y.leaves)if(!proof(l,r))return false
    return true
  }
  for(const l of left)for(const r of right){
    segments++
    if(!clear(gap(l,r))&&!visit(l.tree(),r.tree()))
      return {ok:false,bound:0,segments,triangles,splits,pair:l.id+' / '+r.id}
  }
  return {ok:true,bound,segments,triangles,splits,pair:''}
}
export const certifyArms=certifyMotion
