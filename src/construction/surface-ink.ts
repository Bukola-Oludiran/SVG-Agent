/** Attach an authored ink stroke to the local triangles it crosses. The
 * stored data is a short list of triangle numbers and weights. A new
 * view uses the live mesh and performs visibility again, including at
 * the edge of the silhouette. */
import { z } from 'zod'
import type { Part } from './board'


import { add,mul,det,lerp2,distance2,spline,clamp,dist,xy,placement,type V,type P,type Pixel } from './space'

const style={
 mesh:z.string().regex(/^[a-z][a-zA-Z0-9-]{1,135}$/),
 index:z.number().int().min(0).max(10000).default(0),
 id:placement.id,
 width:z.number().finite().min(.01).max(8).default(1),
 load:z.array(z.number().finite().min(0).max(3)).min(2).max(48).refine(a=>a.some(x=>x>0)).default([.02,1,.01]),
 tone:z.enum(['ink','paper']).default('ink'),
 finishOnly:z.boolean().default(false),
}
export const inkTrace=z.object({...style,points:z.array(xy).min(2).max(48),curve:z.boolean().default(true)}).strict()
const weight=z.number().finite().min(0).max(1)
const address=z.tuple([z.number().int().min(0).max(250000),weight,weight]).refine(q=>q[1]+q[2]<=1.000001)
export const surfaceInk=z.object({...style,
  faces:z.number().int().min(1).max(250000),
  vertices:z.number().int().min(3).max(250000),
  knots:z.array(address).min(2).max(1600),
}).strict()
export const surfaceSet=z.array(surfaceInk).max(160).superRefine((rows,ctx)=>{
  if(rows.reduce((n,s)=>n+s.knots.length,0)>5000)ctx.addIssue({code:'custom',message:'Reduce the number of brush knots.'})
  if(new Set(rows.map(s=>s.id)).size!==rows.length)ctx.addIssue({code:'custom',message:'Each surface stroke needs a unique id.'})
})
export type Trace=z.input<typeof inkTrace>
export type SurfaceInk=z.output<typeof surfaceInk>
type Address=z.output<typeof address>
export type MeshRecord={part:Part;key:string;index:number;vertices:V[];triangles:number[][]}
const point=([i,u,v]:Address,vertices:V[],faces:number[][])=>{
   const [a,b,c]=faces[i]!
   return add(add(mul(vertices[a!]!,1-u-v),vertices[b!]!,u),vertices[c!]!,v)
}
export function drawSurfaceInk({part,key,index,vertices,triangles}:MeshRecord,rows:SurfaceInk[]){
   if(!part.want('ink'))return
   for(const r of rows){
     if(r.mesh!==key||r.index!==index)continue
     if(r.faces!==triangles.length||r.vertices!==vertices.length||r.knots.some(([i])=>i>=triangles.length)){
       part.warn('Surface resolution changed. Reproject stroke '+r.id+' on '+key+'.')
       continue
     }
     if(r.finishOnly&&part.board.options.spot?.pass!=='finish')continue
     const pts=r.knots.map(q=>point(q,vertices,triangles))
     part.line('inlay-'+r.id,pts,{load:r.load,pen:r.tone==='paper'?'shine':'line',weight:r.width,lift:.00046})
   }
}
type Interval={id:number;a:number;b:number;depth:number}
export function projectStroke(t:z.output<typeof inkTrace>,m:MeshRecord):SurfaceInk{
 const {part,vertices,triangles}=m
 const pix=vertices.map(part.project)
 const points=t.curve&&t.points.length>2?spline(t.points.map(([x,y])=>[x,y,0]),5).map(([x,y]):P=>[x,y]):t.points
 if(points.length*triangles.length>3000000)throw Error('Use fewer guide points on this mesh.')
 const samples:Address[]=[]
 const world=vertices.map(part.world)
 // Literal screen interpolation is wrong for a sharply receding surface.
 // Convert screen barycentrics back using reciprocal depth at each corner.
 const facets=triangles.flatMap(([i,j,k],id)=>{
   const [a,b,c]=[pix[i!]!,pix[j!]!,pix[k!]!],area=det(a.p,b.p,c.p)
   if(Math.abs(area)<1e-11)return []
   const weights=(q:P):V=>[det(b.p,c.p,q)/area,det(c.p,a.p,q)/area,det(a.p,b.p,q)/area]
   return [{id,weights,tri:[a,b,c] as [Pixel,Pixel,Pixel]}]
 })
 const byID=new Map(facets.map(f=>[f.id,f]))
 let last:V|undefined
 for(let i=1;i<points.length;i++){
    const a=points[i-1]!,b=points[i]!
    if(distance2(a,b)<1e-9)continue
    const spans:Interval[]=[]
    const cuts=new Set([0,1])
    for(const f of facets){
      const left=f.weights(a),right=f.weights(b)
      let lo=0,hi=1
      for(let k=0;k<3;k++){
        const x=left[k]!,y=right[k]!
        if(x<0&&y<0){hi=-1;break}
        if(x<0)lo=Math.max(lo,x/(x-y))
        if(y<0)hi=Math.min(hi,x/(x-y))
      }
      if(hi-lo<1e-9)continue
      cuts.add(lo);cuts.add(hi)
      spans.push({id:f.id,a:lo,b:hi,depth:0})
    }
    const order=[...cuts].sort((u,v)=>u-v)
    if(order.length*spans.length>2500000)throw Error('The surface folds too many times along this stroke.')
    let previous:number|undefined
    for(let j=1;j<order.length;j++){
       const lo=order[j-1]!,hi=order[j]!,mid=(lo+hi)/2
       if(hi-lo<1e-9)continue
       let best:Interval|undefined
       for(const s of spans){
          if(mid<s.a||mid>s.b)continue
          const f=byID.get(s.id)!
          s.depth=f.weights(lerp2(a,b,mid)).reduce((sum,v,k)=>sum+v*f.tri[k]!.q,0)
          if(!best||s.depth>best.depth)best=s
       }
       if(!best)throw Error('Stroke '+t.id+' leaves '+t.mesh+' near point '+i+'. Move its guide inside the surface.')
       const f=byID.get(best.id)!
       // A hidden edge can also split this interval. When the frontmost
       // triangle has not changed, keep the long straight line across it.
       // Leave a knot at each change of direction or visible triangle.
       const extend=best.id===previous
       previous=best.id
       for(const end of extend?[hi]:[lo,hi]){
          const w=f.weights(lerp2(a,b,end)).map((v,k)=>v*(part.cam.ortho?1:f.tri[k]!.q))
          const sum=w[0]!+w[1]!+w[2]!
          const clean=(v:number)=>Math.round(clamp(v/sum)*1e7)/1e7
          const knot:Address=[f.id,clean(w[1]!),clean(w[2]!)]
          const sample=point(knot,world,triangles)
          if(last&&dist(last,sample)<1e-6*part.size)continue
          if(last&&end===lo&&dist(last,sample)>.001*part.size)
            throw Error('Stroke '+t.id+' crosses two disconnected surfaces. Split it at the fold.')
          if(extend)samples[samples.length-1]=knot
          else samples.push(knot)
          last=sample
       }
    }
 }
 return surfaceInk.parse({id:t.id,index:t.index,mesh:t.mesh,width:t.width,load:t.load,tone:t.tone,
      finishOnly:t.finishOnly,faces:triangles.length,vertices:vertices.length,knots:samples})
}
