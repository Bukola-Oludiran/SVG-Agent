/** Brush pressure is sampled on the original projected centerline. When a
 * foreground object splits one stroke, the returning mark must resume the
 * existing pressure curve instead of growing a fresh point at the gap. */
import { type P,clamp,distance2,lerp,lerp2 } from './space'
export function loadedStrokes(reference:P[],runs:P[][],width:number,load:number[]){
 if(reference.length<2||load.length<2||!load.some(n=>n>0)||load.some(n=>n<0||!Number.isFinite(n)))
    throw Error('Use at least two pressure samples and one positive width.')
 const distance=[0]
 for(let i=1;i<reference.length;i++)distance.push(distance[i-1]!+distance2(reference[i-1]!,reference[i]!))
 const end=distance.at(-1)!
 if(!(end>1e-9))return []
 let cursor=1
 const locate=(p:P,q:P)=>{
   let closest=Infinity,start=0,found=cursor
   for(let i=cursor;i<reference.length;i++){
     const a=reference[i-1]!,b=reference[i]!
     const x=b[0]-a[0],y=b[1]-a[1]
     const size=x*x+y*y
     if(size<1e-18)continue
     const t=clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/size)
     const error=distance2(p,lerp2(a,b,t))
     if(error<closest){
        closest=error;found=i;start=lerp(distance[i-1]!,distance[i]!,t)
     }
     if(error<1e-7&&t<.9999999&&(q[0]-p[0])*x+(q[1]-p[1])*y>0){
        found=i;start=lerp(distance[i-1]!,distance[i]!,t);break
     }
   }
   cursor=found
   return start
 }
 const radius=(at:number)=>{
   const f=clamp(at/end)*(load.length-1)
   const i=Math.min(load.length-2,Math.floor(f))
   return width*.5*lerp(load[i]!,load[i+1]!,f-i)
 }
 const result:P[][]=[]
 let budget=0
 for(const stroke of runs){
   if(stroke.length<2)continue
   let arc=locate(stroke[0]!,stroke[1]!)
   const points:P[]=[stroke[0]!],radii=[radius(arc)]
   for(let i=1;i<stroke.length;i++){
     const a=stroke[i-1]!,b=stroke[i]!,d=distance2(a,b)
     if(d<1e-10)continue
     // Insert every pressure knot, even in a single ruler-straight segment.
     const inc=end/(load.length-1)
     for(let k=Math.floor(arc/inc)+1;k<load.length-1&&k*inc<arc+d-1e-10;k++){
        if(k*inc<arc+1e-10)continue
        points.push(lerp2(a,b,(k*inc-arc)/d));radii.push(radius(k*inc))
     }
     arc+=d
     points.push(b);radii.push(radius(arc))
   }
   if((budget+=points.length)>180000)throw Error('Too many brush samples.')
   while(cursor<distance.length-1&&distance[cursor]!<arc-1e-6)cursor++
   if(points.length<2)continue
   const rail=(side:number)=>points.map(([x,y],i):P=>{
     const a=points[Math.max(0,i-1)]!,b=points[Math.min(i+1,points.length-1)]!
     const dx=b[0]-a[0],dy=b[1]-a[1],w=side*radii[i]!/(Math.hypot(dx,dy)||1)
     return [x-dy*w,y+dx*w]
   })
   result.push([...rail(1),...rail(-1).reverse()])
 }
 return result
}
