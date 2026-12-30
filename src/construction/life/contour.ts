/** Orthographic hidden-surface removal for the life drawing tool.
 * Resolve the nearest triangle at each sample. Use barycentric interpolation
 * to locate material regions. Only editable cubic paths go to the drawing. */
import {type V,type P,add,sub,cross,mul,clamp} from '../space'
import type {Stage} from './model'
import {safe} from './cues'
import {curve,diff,dp} from './ink'

export type Shell={xyz:V[],faces:ArrayLike<number>}
export function normals({xyz,faces}:Shell,smooth=1){
  const n=xyz.map(():V=>[0,0,0])
  for(let j=0;j<faces.length;j+=3){
    const a=faces[j]!,b=faces[j+1]!,c=faces[j+2]!,o=xyz[a]!
    const v=cross(sub(xyz[b]!,o),sub(xyz[c]!,o))
    n[a]=add(n[a]!,v);n[b]=add(n[b]!,v);n[c]=add(n[c]!,v)
  }
  let u=n.map(v=>safe(v))
  for(let k=0;k<smooth;k++){
    const next=u.map(v=>mul(v,3))
    for(let j=0;j<faces.length;j+=3){
      const a=faces[j]!,b=faces[j+1]!,c=faces[j+2]!
      next[a]=add(next[a]!,add(u[b]!,u[c]!))
      next[b]=add(next[b]!,add(u[c]!,u[a]!))
      next[c]=add(next[c]!,add(u[a]!,u[b]!))
    }
    u=next.map((v,i)=>safe(v,u[i]!))
  }
  return u
}

function reduce(points:P[],err:number){
  if(points.length<=2)return points
  const result:P[]=[]
  function split(a:number,b:number){
    const start=points[a]!,d=diff(points[b]!,start),sq=dp(d,d)
    let cut=-1,delta=err*err
    for(let i=a+1;i<b;i++){
      const q=diff(points[i]!,start),t=sq>0?clamp(dp(q,d)/sq):0
      const x=q[0]-d[0]*t,y=q[1]-d[1]*t,e=x*x+y*y
      if(e>delta){delta=e;cut=i}
    }
    if(cut<0)result.push(start)
    else{split(a,cut);split(cut,b)}
  }
  split(0,points.length-1)
  result.push(points[points.length-1]!)
  return result
}
/** Average adjacent samples before fitting. Preserve sharp turns and
 * keep a common contour for the outside stroke and the base fill. */
export function fair(ps:P[],scale:number,closed:boolean,soft=1){
  if(ps.length<4)return ps
  const r=Math.min(Math.floor(ps.length/4),Math.max(2,Math.ceil(2.45*soft/scale)))
  const n=ps.length
  const vals=ps.map(([a,b],i):P=>{
    const width=closed?r:Math.min(r,i,n-1-i)
    if(!width)return [a,b]
    let x=a*(width+1),y=b*(width+1)
    for(let j=1;j<=width;j++){
      const w=width+1-j,l=ps[(n+i-j)%n]!,h=ps[(i+j)%n]!
      x+=(l[0]+h[0])*w;y+=(l[1]+h[1])*w
    }
    return [x/(width+1)**2,y/(width+1)**2]
  })
  if(closed){
    const h=Math.floor(ps.length*.5)
    const a=reduce(vals.slice(0,h+1),.36*soft),b=reduce([...vals.slice(h),vals[0]!],.36*soft)
    return [...a.slice(0,-1),...b.slice(0,-1)]
  }
  return reduce(vals,.34*soft)
}
export function projectSurface(v:Stage,{xyz,faces}:Shell,pitch=.66){
  const points=xyz.map(v.pt),zs=xyz.map(v.depth)
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
  const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),b=Math.max(...ys)
  const step=Math.max(pitch,(r-l)/1640,(b-u)/1640)
  const x0=l-3*step,y0=u-3*step
  const w=Math.ceil((r-l)/step)+7,h=Math.ceil((b-u)/step)+7
  const x=xs.map(p=>(p-x0)/step),y=ys.map(p=>(p-y0)/step)
  const grid=w*h
  const depth=new Float32Array(grid).fill(-Infinity)
  const id=new Int32Array(grid).fill(-1)
  const B=new Float32Array(grid),C=new Float32Array(grid)
  for(let j=0;j<faces.length;j+=3){
    const i=faces[j]!,k=faces[j+1]!,m=faces[j+2]!
    const a=x[i]!,b=y[i]!,ux=x[k]!-a,uy=y[k]!-b,vx=x[m]!-a,vy=y[m]!-b
    const den=ux*vy-uy*vx
    if(Math.abs(den)<1e-9)continue
    const i0=Math.ceil(Math.min(a,x[k]!,x[m]!)),i1=Math.floor(Math.max(a,x[k]!,x[m]!))
    const j0=Math.ceil(Math.min(b,y[k]!,y[m]!)),j1=Math.floor(Math.max(b,y[k]!,y[m]!))
    const z=zs[i]!,uz=zs[k]!-z,vz=zs[m]!-z
    for(let row=j0;row<=j1;row++){
      for(let col=i0;col<=i1;col++){
        const s=((col-a)*vy-(row-b)*vx)/den,t=((row-b)*ux-(col-a)*uy)/den
        if(s< -1e-7||t< -1e-7||s+t>1.0000001)continue
        const p=row*w+col,d=z+uz*s+vz*t
        if(d<=depth[p]!)continue
        depth[p]=d;id[p]=j;B[p]=s;C[p]=t
      }
    }
  }
  const at=(p:P)=>Math.round((p[1]-y0)/step)*w+Math.round((p[0]-x0)/step)
  const sample=(p:P)=>{
    if(p[0]<x0||p[0]>x0+step*(w-1)||p[1]<y0||p[1]>y0+step*(h-1))return -Infinity
    return depth[at(p)]!
  }
  const visible=(p:V,bias=.022)=>sample(v.pt(p))<v.depth(p)+bias
  const occupied:number[]=[]
  for(let i=0;i<grid;i++)if(id[i]!>=0)occupied.push(i)
  function field(data:ArrayLike<number>){
    const arr=new Float32Array(grid)
    for(const i of occupied){
      const j=id[i]!,a=data[faces[j]!]!
      arr[i]=a+(data[faces[j+1]!]!-a)*B[i]!+(data[faces[j+2]!]!-a)*C[i]!
    }
    return arr
  }
  const xy=(i:number):P=>[x0+step*((i%w)-.5),y0+step*(Math.floor(i/w)-.5)]
  function regions(inside?:(i:number)=>boolean,minimum=3,soft=1){
    const mask=new Uint8Array(grid)
    for(const i of occupied)if(!inside||inside(i))mask[i]=1
    const edges=new Map<number,number>()
    const put=(p:number,k:number)=>edges.set(p,(edges.get(p)??0)|(1<<k))
    for(const i of occupied){
      if(!mask[i])continue
      if(!mask[i-w])put(i,0)
      if(!mask[i+1])put(i+1,1)
      if(!mask[i+w])put(i+w+1,2)
      if(!mask[i-1])put(i+w,3)
    }
    const deltas=[1,w,-1,-w]
    const loops:P[][]=[]
    for(const start of edges.keys()){
      while(edges.has(start)){
        let a=start,t=0
        let area=0
        const raw:P[]=[]
        do{
          const bits=edges.get(a)!
          let k=0
          for(const d of [1,0,3,2]){
            k=(t+d)%4
            if(bits&(1<<k))break
          }
          if(!bits||!(bits&(1<<k)))throw Error('Open contour in projected surface')
          const rest=bits&~(1<<k)
          if(rest)edges.set(a,rest)
          else edges.delete(a)
          if(k===1||k===3)area+=(k===1?1:-1)*(a%w)
          raw.push(xy(a));a+=deltas[k]!;t=k
        }while(a!==start)
        if(Math.abs(area)*step*step<minimum)continue
        const ps=fair(raw,step,true,soft)
        if(ps.length>=3)loops.push(ps)
      }
    }
    return loops
  }
  /** Draw an open stroke on the boundary of two visible surfaces.
   * Stop when a third part passes in front. Never continue a seam
   * through hidden geometry or around the outside of the figure. */
  function lines(test:(a:number,b:number)=>boolean,min=6,soft=1){
    const adjacent=new Map<number,Set<number>>()
    function connect(a:number,b:number){
      if(!adjacent.has(a))adjacent.set(a,new Set())
      if(!adjacent.has(b))adjacent.set(b,new Set())
      adjacent.get(a)!.add(b);adjacent.get(b)!.add(a)
    }
    for(const i of occupied){
      if(id[i+1]!>=0&&test(i,i+1))connect(i+1,i+w+1)
      if(id[i+w]!>=0&&test(i,i+w))connect(i+w,i+w+1)
    }
    const strokes:P[][]=[]
    function walk(start:number){
      let a=start
      const stroke=[xy(a)]
      do{
        const choices=adjacent.get(a)!
        if(!choices.size)break
        const b=choices.values().next().value!
        choices.delete(b);adjacent.get(b)!.delete(a)
        a=b;stroke.push(xy(a))
      }while(a!==start)
      if(stroke.length*step<min)return
      const closed=stroke.length>4&&a===start
      if(closed)stroke.pop()
      const smooth=fair(stroke,step,closed,soft)
      if(closed)smooth.push(smooth[0]!)
      if(smooth.length>1)strokes.push(smooth)
    }
    for(const [a,b] of adjacent)if(b.size===1)walk(a)
    for(const [a,b] of adjacent)while(b.size)walk(a)
    return strokes
  }
  const path=(inside?:(i:number)=>boolean,min=3,soft=1)=>
    regions(inside,min,soft).map(q=>curve(q,true,.837)).join('')
  return {step,w,h,occupied,field,depth,id,at,sample,visible,regions,lines,path,xy,points,zs}
}
export type Projection=ReturnType<typeof projectSurface>
