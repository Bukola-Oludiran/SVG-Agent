/** Intersections of the same section triangles used to ink an exposure.
 * Exclude tangency. A line must pass through a surface, not rest on it.
 * This is a transit check, in addition to the analytic bearing gaps. */
import {type V,sub,cross,dot,mix} from '../space'
import {type Surface,loft} from './geometry'
type Bounds={lo:V,hi:V}
type Face=Bounds&{a:V,b:V,c:V}
type Tree=Bounds&{left?:Tree,right?:Tree,faces?:Face[]}
function bounds(a:V,b:V,c:V):Bounds{
  return {lo:[Math.min(a[0],b[0],c[0]),Math.min(a[1],b[1],c[1]),Math.min(a[2],b[2],c[2])],
          hi:[Math.max(a[0],b[0],c[0]),Math.max(a[1],b[1],c[1]),Math.max(a[2],b[2],c[2])]}
}
function triangles(s:Surface){
  const {xyz,faces}=loft(s)
  const list:Face[]=[]
  for(let k=0;k<faces.length;k+=3){
    const a=xyz[faces[k]!]!,b=xyz[faces[k+1]!]!,c=xyz[faces[k+2]!]!
    list.push({a,b,c,...bounds(a,b,c)})
  }
  return list
}
function index(name:string,owner:Surface['owner'],list:Face[]){
  function build(faces:Face[]):Tree{
    const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity]
    for(const f of faces)for(let d=0;d<3;d++){
      lo[d]=Math.min(lo[d]!,f.lo[d]!);hi[d]=Math.max(hi[d]!,f.hi[d]!)
    }
    if(faces.length<=10)return {lo,hi,faces}
    const span=sub(hi,lo)
    const d=span.indexOf(Math.max(...span))
    const p=(a:Face)=>a.lo[d]!+a.hi[d]!
    faces.sort((a,b)=>p(a)-p(b))
    const split=faces.length>>1
    return {lo,hi,left:build(faces.slice(0,split)),right:build(faces.slice(split))}
  }
  return {name,owner,...build(list)}
}
export function collider(s:Surface){
  return index(s.name,s.owner,triangles(s))
}

/** A sewn panel uses coordinate offsets, not vertex numbers. Keep the
 * material split made by wardrobe() at the armholes. */
export function panelCollider(name:string,owner:Surface['owner'],
  panel:{pos:Float32Array|Float64Array,indices:Uint32Array,parts:Uint16Array},part?:number){
  const {pos,indices,parts}=panel
  const vertices:V[]=[]
  for(let i=0;i<pos.length;i+=3)vertices.push([pos[i]!,pos[i+1]!,pos[i+2]!])
  const list:Face[]=[]
  for(let k=0;k<indices.length;k+=3){
    if(part!==undefined&&parts[k/3]!==part)continue
    const a=vertices[indices[k]!/3]!,b=vertices[indices[k+1]!/3]!,c=vertices[indices[k+2]!/3]!
    list.push({a,b,c,...bounds(a,b,c)})
  }
  if(!list.length)throw Error('Missing panel '+name)
  return index(name,owner,list)
}
export function overlaps(a:Bounds,b:Bounds){
  for(let d=0;d<3;d++)if(a.hi[d]!<b.lo[d]!||a.lo[d]!>b.hi[d]!)return false
  return true
}
function pierce(a:V,b:V,q:Face){
  const u=sub(q.b,q.a),v=sub(q.c,q.a),n=cross(u,v)
  const d=dot(n,sub(a,q.a)),e=dot(n,sub(b,q.a))
  if(d*e>=0||Math.min(Math.abs(d),Math.abs(e))<1e-7*Math.hypot(...n))return
  const t=d/(d-e),h=mix(a,b,t)
  const w=sub(h,q.a),m=dot(n,n)
  const s=dot(n,cross(w,v)),r=dot(n,cross(u,w))
  // Touching an edge is ambiguous at the barrel's tangent columns.
  // Report only crossings of a triangle interior. The boundary is
  // shared by two triangles and can round to either side.
  const eps=m*1e-10
  if(s>eps&&r>eps&&s+r<m-eps)return h
}
function overlap(a:Tree,b:Tree):V|undefined{
  if(!overlaps(a,b))return
  if(a.left)return overlap(b,a.left)??overlap(b,a.right!)
  if(b.left)return overlap(a,b.left)??overlap(a,b.right!)
  for(const f of a.faces!)for(const q of b.faces!){
    if(!overlaps(f,q))continue
    const p=pierce(f.a,f.b,q)??pierce(f.b,f.c,q)??pierce(f.c,f.a,q)
      ??pierce(q.a,q.b,f)??pierce(q.b,q.c,f)??pierce(q.c,q.a,f)
    if(p)return p
  }
}
/** Reject whole pairs before tessellating the moving item. Each hit is
 * a witness in actor space. A palm and its forearm form one closed loft. */
export function extents(item:Surface):Bounds{
  const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity]
  for(const row of item.rows)for(const p of row){
    if(!Number.isFinite(p[0]+p[1]+p[2]))throw Error('Non-finite '+item.name+' vertex')
    for(let d=0;d<3;d++){
      if(lo[d]!>p[d]!)lo[d]=p[d]!
      if(hi[d]!<p[d]!)hi[d]=p[d]!
    }
  }
  if(lo[0]===Infinity)throw Error('Missing '+item.name+' surface')
  return {lo,hi}
}
export function crossings(item:Surface,targets:ReturnType<typeof collider>[]){
  const boundsOfItem=extents(item)
  const boxes=targets.filter(t=>overlaps(t,boundsOfItem))
  if(!boxes.length)return []
  const mesh=loft(item)
  const hits:{object:string,at:V}[]=[]
  for(const box of boxes){
    for(let i=0;i<mesh.faces.length;i+=3){
      const a=mesh.xyz[mesh.faces[i]!]!,b=mesh.xyz[mesh.faces[i+1]!]!,c=mesh.xyz[mesh.faces[i+2]!]!
      const span=bounds(a,b,c)
      if(!overlaps(box,span))continue
      const at=overlap({faces:[{a,b,c,...span}],...span},box)
      if(at){hits.push({object:box.name,at});break}
    }
  }
  return hits
}
export function clash(a:Surface[],objects:ReturnType<typeof collider>[]){
  const hits:{owner:string,object:string,at:V}[]=[]
  for(const s of a){
    const t=collider(s)
    for(const o of objects){
      const at=overlap(t,o)
      if(at)hits.push({owner:s.owner+'-'+s.name,object:o.owner+'-'+o.name,at})
    }
  }
  return hits
}

/** A zero pad gap alone does not rule out a slide. Check that the
 * very same point on the key still belongs to the deformed skin,
 * even when many points on a flattened patch have equal clearance. */
export function distanceTo(point:V,tree:ReturnType<typeof collider>){
  let best=Infinity
  const squared=(p:V)=>dot(p,p)
  function edge(a:V,b:V){
    const e=sub(b,a),d=dot(e,e)
    const u=d>0?Math.max(0,Math.min(1,dot(e,sub(point,a))/d)):0
    return squared(sub(point,mix(a,b,u)))
  }
  function face({a,b,c}:Face){
    const u=sub(b,a),v=sub(c,a),n=cross(u,v),m=squared(n)
    if(m>1e-25){
      const w=sub(point,a),s=dot(cross(w,v),n),r=dot(cross(u,w),n)
      if(s>=0&&r>=0&&s+r<=m)return dot(n,w)**2/m
    }
    return Math.min(edge(a,b),edge(b,c),edge(c,a))
  }
  function visit(p:Tree){
    let lower=0
    for(let i=0;i<3;i++)lower+=Math.max(p.lo[i]!-point[i]!,point[i]!-p.hi[i]!,0)**2
    if(lower>best)return
    if(p.left){visit(p.left);visit(p.right!)}
    else for(const f of p.faces!)best=Math.min(best,face(f))
  }
  visit(tree)
  return Math.sqrt(best)
}

/** Test a compiled drawing directly. Indices address coordinates, not vertex
 * numbers. A print on a face carries no additional physical thickness. */
export type Skin={pos:Float32Array|Float64Array,indices:Uint32Array,solid:number}
export function boundsOf(skin:Pick<Skin,'pos'>):Bounds{
  const {pos}=skin
  if(!pos.length||pos.length%3)throw Error('Incomplete contact mesh')
  const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<pos.length;i+=3){
    for(let axis=0;axis<3;axis++){
      const v=pos[i+axis]!
      if(!Number.isFinite(v))throw Error('Non-finite contact mesh')
      if(v<lo[axis]!)lo[axis]=v
      if(v>hi[axis]!)hi[axis]=v
    }
  }
  return {lo,hi}
}
export function indexedCrossings(skin:Skin,targets:ReturnType<typeof collider>[]){
  const {pos,indices,solid}=skin,span=boundsOf(skin)
  if(solid%3||solid>indices.length||!solid)throw Error('Incomplete contact faces')
  const at=(i:number):V=>[pos[i]!,pos[i+1]!,pos[i+2]!]
  const hits:{object:string,at:V,triangle:number}[]=[]
  for(const box of targets){
    if(!overlaps(span,box))continue
    const {lo,hi}=box
    outer:for(let i=0;i<solid;i+=3){
      const a=indices[i]!,b=indices[i+1]!,c=indices[i+2]!
      if(Math.max(a,b,c)+2>=pos.length)throw Error('Missing contact vertex')
      // Reject high volume portraits before allocating triangles.
      for(const d of [1,2,0]){
        const u=pos[a+d]!,v=pos[b+d]!,w=pos[c+d]!
        if(Math.min(u,v,w)>hi[d]!||Math.max(u,v,w)<lo[d]!)continue outer
      }
      const A=at(a),B=at(b),C=at(c),size=bounds(A,B,C)
      const point=overlap({faces:[{a:A,b:B,c:C,...size}],...size},box)
      if(point){hits.push({object:box.name,at:point,triangle:i/3});break}
    }
  }
  return hits
}

/** Diagnostic only. Return the actual segment inside each pair of
 * intersecting faces so an animator can see the seam from both sides.
 * Keep these measurements before quantization, projection and paint. */
export function crossingLines(source:Skin,target:ReturnType<typeof panelCollider>){
  const {pos,indices,solid}=source
  if(solid%3||solid>indices.length||!solid)throw Error('Incomplete contact faces')
  const lines:[V,V][]=[]
  if(!overlaps(boundsOf(source),target))return lines
  function collect(f:Face,q:Tree){
    if(!overlaps(f,q))return
    if(q.left){collect(f,q.left);collect(f,q.right!);return}
    for(const t of q.faces!){
      if(!overlaps(f,t))continue
      const pts=[pierce(f.a,f.b,t),pierce(f.b,f.c,t),pierce(f.c,f.a,t),
        pierce(t.a,t.b,f),pierce(t.b,t.c,f),pierce(t.c,t.a,f)].filter((x):x is V=>!!x)
      if(pts.length>=2)lines.push([pts[0]!,pts[1]!])
    }
  }
  const pt=(k:number):V=>{
    const i=indices[k]!
    if(i%3||i+2>=pos.length)throw Error('Missing contact vertex')
    return [pos[i]!,pos[i+1]!,pos[i+2]!]
  }
  for(let k=0;k<solid;k+=3){
    const a=pt(k),b=pt(k+1),c=pt(k+2)
    collect({a,b,c,...bounds(a,b,c)},target)
  }
  return lines
}
