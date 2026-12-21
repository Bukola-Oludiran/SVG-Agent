/** Locate the T overlaps at the base of the skull. Cut the actual
 * triangulated head with the longitudinal edges of the neck. The
 * outline below the jaw and the nuchal edge use the same joint as
 * the study. Neither a camera turn nor an earlobe moves this joint. */
import type {Part} from './board'
import type {Neck} from './cervical'
import {type V,X,Y,Z,sub,norm,dot,cross,mix,dist,clamp,range} from './space'

type Tri={a:V;u:V;v:V;normal:V}
function hit(a:V,b:V,r:Tri){
  const axis=sub(b,a),d=-dot(axis,r.normal)
  if(Math.abs(d)<1e-13)return
  const q=sub(a,r.a)
  const h=dot(q,r.normal)/d
  if(h< -1e-8||h>1.00000001)return
  const c=cross(q,axis),s=dot(c,r.v)/d,t=-dot(c,r.u)/d
  if(s< -1e-7||t< -1e-7||s+t>1.0000001)return
  return clamp(h)
}
/** The first intersection coming up from the shoulders is the one
 * that remains visible under the angle of the jaw. In a fold there
 * can be several intersections on the same meridian. */
export function neckSeam(n:Neck,head:V[][],count:number){
 let floor=Infinity
 for(const row of head)for(const v of row)floor=Math.min(floor,v[1])
 const axes=[X,Y,Z].map(n.skull.vector)
 const local=(v:V):V=>{
    const d=sub(v,n.skull.at)
    return [dot(d,axes[0]!),dot(d,axes[1]!),dot(d,axes[2]!)]
 }
 const rows=n.skin(count).map(row=>row.map(local))
 // A coarse spatial index removes almost all segment/face pairs.
 const grid=new Map<number,Tri[]>(),num=head[0]!.length
 const index=(x:number)=>Math.floor(x*18)
 const boxes=(a:V,b:V,c:V,emit:(key:number)=>void)=>{
   const lo=index(Math.min(a[0],b[0],c[0])),hi=index(Math.max(a[0],b[0],c[0]))
   const near=index(Math.min(a[2],b[2],c[2])),far=index(Math.max(a[2],b[2],c[2]))
   for(let x=lo;x<=hi;x++)for(let z=near;z<=far;z++)emit(x*128+z)
 }
 function triangle(a:V,b:V,c:V){
   if(a[1]>0&&b[1]>0&&c[1]>0)return
   const u=sub(b,a),v=sub(c,a)
   const plane={a,u,v,normal:cross(u,v)}
   boxes(a,b,c,key=>{
      const bucket=grid.get(key)
      if(bucket)bucket.push(plane)
      else grid.set(key,[plane])
   })
 }
 for(let i=1;i<head.length;i++){
   const prev=head[i-1]!,next=head[i]!
   for(let j=0;j<num;j++){
      const k=(j+1)%num
      triangle(prev[j]!,prev[k]!,next[k]!)
      triangle(prev[j]!,next[k]!,next[j]!)
   }
 }
 return range(count,j=>{
   for(let i=1;i<rows.length;i++){
     const a=rows[i-1]![j]!,b=rows[i]![j]!
     if(Math.max(a[1],b[1])<floor)continue
     let closest=Infinity
     boxes(a,b,a,key=>{
        const cells=grid.get(key)
        if(!cells)return
        for(const plane of cells){
           const t=hit(a,b,plane)
           if(t!=null&&t<closest)closest=t
        }
     })
     if(closest!==Infinity)return mix(a,b,closest)
   }
   return null
 })
}
export function drawNeckSeam(p:Part,n:Neck,skull:V[][],count:number){
 const edge=neckSeam(n,skull,count)
 const points=edge.filter((q):q is V=>!!q)
 const frame=(q:V|null)=>q&&p.world(q)
 const site=(u:number)=>edge[(Math.round(u*count)+count)%count]!
 const join=(name:string,q:V|null)=>{
    if(q)p.pin(name,q)
 }
 join('throat-join',site(0))
 join('nape-join',site(.5))
 join('right-jaw-join',site(-.25))
 join('left-jaw-join',site(.25))
 p.measure('neck-seam',{hits:points.length,count,points:edge.map(frame)})
 // A crease dies away before it can make a ring round the neck.
 // Deliberately break the line in the soft tissue behind the ear.
 const camera=norm(p.cam.toEye(p.world([0,0,0])))
 const below=-dot(camera,p.vector(Y))/p.size
 const behind=-dot(camera,p.vector(Z))/p.size
 const map=p.board.options.scaffold==='neck-map'
 const cut=(id:string,start:number,end:number,strength:number)=>{
    let line:V[]=[]
    const finish=()=>{
       if(line.length>1){
         if(map)p.guide('rough-side',line,'forms','accent',1.67)
         if(strength>.05)p.line(id,line,{pen:'crease',weight:strength,load:[.06,.72,1,.77,.11],lift:.0021})
       }
       line=[]
    }
    for(let j=Math.round(start*count);j<=Math.round(end*count);j++){
       const a=site(j/count),b=line.at(-1)
       if(!a||b&&dist(b,a)>.101)finish()
       if(a)line.push(a)
    }
    finish()
 }
 cut('occipital-fold',.345,.655,.92*clamp((behind+.32)/.77))
 cut('under-chin',-.159,.159,.83*clamp((below+.08)/.27))
}
