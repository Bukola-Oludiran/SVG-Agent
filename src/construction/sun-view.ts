/** A second, orthographic view along one directional light. The part of
 * a receiving triangle covered in this view is a cast shadow. Transfer
 * the covered polygons back through the receiver's barycentrics. This
 * keeps a brim's shadow attached to a turning head in perspective. */
import {type P,type V,type Pixel,type Camera,perpendicular,cross,det,dot,sub,mul,add,norm,length,mix} from './space'
import {castPoint} from './media'
import {boundaries} from './boundaries'
import {Visibility,positiveHalf,substantial,type Face,type Tri} from './visibility'
import type {MeshRecord} from './surface-ink'
import type {Board} from './board'

type Block={owner:string;id:string;vertices:V[];triangles:number[][]}
const byBoard=new WeakMap<Board,Block[]>()
export function rememberCaster(m:MeshRecord){
   const b=m.part.board
   let q=byBoard.get(b)
   if(!q){q=[];byBoard.set(b,q)}
   q.push({owner:m.part.owner,id:m.key,triangles:m.triangles,vertices:m.vertices.map(v=>m.part.world(v))})
}
/** Keep even triangles seen edge-on from the drawing camera. Their
 * shadows have area when a lamp is above or to the side. */
function triangle(tri:Tri,owner:string,id:string,normal:V):Face|undefined{
 const [a,b,c]=tri,x=a.p,y=b.p,z=c.p,area=det(x,y,z)
 if(Math.abs(area)<1e-13)return
 return {owner,id,tri,area,normal,paint:'#000000',
    lo:[Math.min(x[0],y[0],z[0]),Math.min(x[1],y[1],z[1])],hi:[Math.max(x[0],y[0],z[0]),Math.max(x[1],y[1],z[1])],
    depth:(a.depth+b.depth+c.depth)/3}
}
const edges=(q:P[])=>{
 const sign=Math.sign(q.reduce((s,p,i)=>s+det([0,0],p,q[(i+1)%q.length]!),0))||1
 return q.map(([x,y],i):V=>{
   const [u,v]=q[(i+1)%q.length]!,k=sign/(Math.hypot(u-x,v-y)||1)
   return [(y-v)*k,(u-x)*k,(x*v-y*u)*k]
 })
}
export function castMap(board:Board,toward:V){
 const cam=board.cam,up=perpendicular(toward,cam.up),right=cross(up,toward)
 const marks=byBoard.get(board)
 if(!marks?.length&&board.faces.length)throw Error('Assemble the drawing with cast shadows enabled before rendering.')
 const all=marks??[]
 let x0=Infinity,y0=Infinity,x1=-Infinity,y1=-Infinity,depth0=Infinity,depth1=-Infinity
 for(const m of all)for(const v of m.vertices){
   const x=dot(v,right),y=dot(v,up),z=dot(v,toward)
   x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
   depth0=Math.min(depth0,z);depth1=Math.max(depth1,z)
 }
 const gain=1.933/Math.max(x1-x0,y1-y0,depth1-depth0,1e-5)
 const dx=.5*(x0+x1),dy=.5*(y0+y1),dz=.5*(depth0+depth1)
 const map=(p:V):Pixel=>{
   const q=(dot(p,toward)-dz)*gain
   return {p:[(dot(p,right)-dx)*gain,(dot(p,up)-dy)*gain],depth:-q,q}
 }
 const faces:Face[]=[]
 for(const m of all){
   const vs=m.vertices.map(map)
   for(const indices of m.triangles){
      if(faces.length>=230000)throw Error('Reduce the shadow caster geometry.')
      const f=triangle([vs[indices[0]!]!,vs[indices[1]!]!,vs[indices[2]!]!],m.owner,m.id,toward)
      if(f)faces.push(f)
   }
 }
 const visibility=new Visibility(faces)
 const cache=new WeakMap<Pixel,Pixel>()
 const station=(v:Pixel)=>{
   const q=cache.get(v)
   if(q)return q
   const r=map(cam.atDepth(v.p,v.depth))
   cache.set(v,r)
   return r
 }
 let count=0
 const patches=(f:Face,visible:P[][])=>{
   // For a grazing plane the form itself already turns away.
   const q=triangle(f.tri.map(station) as Tri,f.owner,f.id,toward)
   if(!q)return []
   const covered:P[][]=[]
   const lit=visibility.patches(q,covered,2.6e-6,!!board.options.spot?.shadows?.simplify&&f.id.endsWith('-cranium'))
   if(!covered.length)return []
   // If no light reaches the triangle there is no need to redraw
   // the individual shadows of every occluding facet.
   if(!lit.length)return visible
   const aperture=visible.map(edges)
   const output:P[][]=[]
   for(const piece of covered){
      const shadow=piece.map(p=>transferPoint(p,q,f,cam))
      for(const lens of aperture){
         if(++count>2400000)throw Error('Too many shadow fragments. Simplify the casting surfaces.')
         let section=shadow
         for(const plane of lens){
           section=positiveHalf(section,plane)
           if(section.length<3)break
         }
         if(substantial(section))output.push(section)
      }
   }
   return output
 }
 return {patches,faces:faces.length}
}
export function transferPoint(p:P,light:Face,f:Face,cam:Camera):P{
 const [a,b,c]=light.tri
 let u=det(b.p,c.p,p)/light.area,v=det(c.p,a.p,p)/light.area,w=1-u-v
 const [x,y,z]=f.tri
 if(!cam.ortho){u*=x.depth;v*=y.depth;w*=z.depth}
 return [(u*x.p[0]+v*y.p[0]+w*z.p[0])/(u+v+w),(u*x.p[1]+v*y.p[1]+w*z.p[1])/(u+v+w)]
}

/** Simplify changes of plane on a constructed face at the scale of
 * the cheek. Average the actual oriented area vectors in world space
 * before thresholding. The eyes, lips, nose, cast edges, silhouette
 * and all model geometry remain untouched. */
function planes(m:Block){
 const pts=m.vertices
 let origin:V=[Infinity,Infinity,Infinity],extent:V=[-Infinity,-Infinity,-Infinity]
 for(const v of pts)for(const i of [0,1,2] as const){
    origin[i]=Math.min(origin[i],v[i])
    extent[i]=Math.max(extent[i],v[i])
 }
 const delta=sub(extent,origin)
 const step=length(delta)/25
 if(step<1e-8)return ()=>undefined
 const size=32,bin=(x:number,y:number,z:number)=>x+size*(y+size*z)
 const local=(v:V)=>mul(sub(v,origin),1/step)
 // Bin area vectors instead of vertices. A lip has many short
 // edges, the forehead has relatively few. Neither gets extra votes.
 const cells=new Map<number,{at:V;n:V;area:number}>()
 for(const [i,j,k] of m.triangles){
    const a=pts[i!]!,b=pts[j!]!,c=pts[k!]!
    const n=cross(sub(b,a),sub(c,a)),w=length(n)
    if(w<1e-14)continue
    const p=local(mul(add(a,add(b,c)),1/3))
    const q=bin(Math.floor(p[0]),Math.floor(p[1]),Math.floor(p[2]))
    let cell=cells.get(q)
    if(!cell){cell={at:[0,0,0],n:[0,0,0],area:0};cells.set(q,cell)}
    cell.at=add(cell.at,p,w)
    cell.n=add(cell.n,n);cell.area+=w
 }
 for(const cell of cells.values())cell.at=mul(cell.at,1/cell.area)
 const byStation=new Map<number,V>()
 const value=(i:number,j:number,k:number):V=>{
    const q=bin(i+1,j+1,k+1)
    const hit=byStation.get(q)
    if(hit)return hit
    let sum:V=[0,0,0]
    for(let z=Math.max(0,k-4);z<=Math.min(25,k+4);z++)
      for(let y=Math.max(0,j-4);y<=Math.min(25,j+4);y++)
        for(let x=Math.max(0,i-4);x<=Math.min(25,i+4);x++){
           const r=cells.get(bin(x,y,z))
           if(!r)continue
           const d=(r.at[0]-i)**2+(r.at[1]-j)**2+(r.at[2]-k)**2
           sum=add(sum,r.n,Math.exp(-d/4.63))
        }
    byStation.set(q,sum)
    return sum
 }
 return (p:V,n:V):V|undefined=>{
   const [x,y,z]=local(p),i=Math.floor(x),j=Math.floor(y),k=Math.floor(z)
   const row=(j:number,k:number)=>mix(value(i,j,k),value(i+1,j,k),x-i)
   const layer=(l:number)=>mix(row(j,l),row(j+1,l),y-j)
   const a=mix(layer(k),layer(k+1),z-k)
   if(length(a)<1e-8)return
   return norm(mix(mul(norm(a),dot(a,n)<0?-1:1),n,.106))
 }
}
export function smoothFace(board:Board){
 const groups=new Map<string,ReturnType<typeof planes>>()
 for(const mesh of byBoard.get(board)??[])if(mesh.id.endsWith('-cranium'))groups.set(mesh.id,planes(mesh))
 const cache=new WeakMap<Pixel,V>()
 return (f:Face,ns:V[])=>{
   const shape=groups.get(f.id)
   if(!shape)return ns
   return f.tri.map((s,i)=>{
      const old=cache.get(s)
      if(old)return old
      const a=shape(board.cam.atDepth(s.p,s.depth),ns[i]!)??ns[i]!
      cache.set(s,a)
      return a
   })
 }
}

/** Project triangles in the direction opposite the same world key.
 * Clip at the receiving plane before projection. Cancel common edges
 * using winding, then stencil the visible subjects above this shape. */
export function floorShapes(board:Board,key:V,plane:number|'auto'){
 const {cam}=board
 const pile=byBoard.get(board)??[]
 let floor=plane==='auto'?Infinity:plane
 if(plane==='auto')for(const m of pile)for(const p of m.vertices)floor=Math.min(floor,p[1])
 if(!Number.isFinite(floor))return []
 if(!cam.ortho&&cam.eye[1]<=floor)throw Error('Set the eye above the floor to see its shadow.')
 const paper:V[]=[[1,0,1],[-1,0,1],[0,1,1],[0,-1,1]]
 const stamps:P[][]=[]
 let size=0
 for(const mesh of pile){
    const points=mesh.vertices.map(p=>p[1]>=floor?castPoint(p,key,floor):null)
    for(const face of mesh.triangles){
      const vs:V[]=[]
      for(let j=0;j<3;j++){
         const i=face[j]!,a=mesh.vertices[i]!,b=mesh.vertices[face[(j+1)%3]!]!,shadow=points[i]
         if(shadow)vs.push(shadow)
         if((a[1]-floor)*(b[1]-floor)<0)vs.push(mix(a,b,(floor-a[1])/(b[1]-a[1])))
      }
      if(vs.length<3)continue
      // Clip at the camera, too. A low lamp can put the far end
      // of an otherwise valid shadow behind the viewer.
      const near:V[]=[]
      for(let j=0;j<vs.length;j++){
         const a=vs[j]!,b=vs[(j+1)%vs.length]!
         const u=cam.depth(a)-2*cam.lens.near,v=cam.depth(b)-2*cam.lens.near
         if(cam.ortho||u>=0)near.push(a)
         if(!cam.ortho&&u*v<0)near.push(mix(a,b,u/(u-v)))
      }
      if(near.length<3)continue
      let q=near.map(cam.plot)
      if(q.some(p=>Math.max(Math.abs(p[0]),Math.abs(p[1]))>1))
        for(const side of paper)q=positiveHalf(q,side)
      if(substantial(q)){
        if((size+=q.length)>820000)throw Error('Simplify the floor shadow.')
        stamps.push(q)
      }
    }
 }
 return boundaries(stamps)
}

