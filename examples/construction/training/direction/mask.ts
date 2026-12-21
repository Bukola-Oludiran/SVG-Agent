// Independent depth raster for a thumbnail. Only used by the evaluator.
// A body region's coverage is a union, even when the same muscle crosses a pixel twice.
import type { Face } from '../../../../src/construction/visibility'
type Point=[number,number]
export type MaskStats=ReturnType<typeof silhouette>
export function silhouette(faces:Face[],n=288){
 const owner=new Int8Array(n*n).fill(-1)
 const z=new Float64Array(n*n).fill(-Infinity),seen=new Uint16Array(n*n)
 const counts=new Uint32Array(12),full=new Uint32Array(12),xx=new Float64Array(12),yy=new Float64Array(12)
 const bucket=(id:string)=>{
   const r=+id.includes('-right-')
   if(id.includes('-hand-'))return r
   if(id.includes('-foot-'))return 2+r
   if(id.includes('-arm-'))return 4+r
   if(id.includes('-leg-'))return 6+r
   if(id.includes('-head-'))return /-(white|iris|pupil)$/.test(id)?9+r:8
   return 11
 }
 const ids=new Map<string,number>()
 const pix=(a:number)=>n*(1+a)*.5-.5
 for(const f of faces){
   if(!ids.has(f.id))ids.set(f.id,bucket(f.id))
   const region=ids.get(f.id)!,bit=1<<region,[a,b,c]=f.tri
   const x=pix(a.p[0]),y=pix(a.p[1]),u=pix(b.p[0]),v=pix(b.p[1]),r=pix(c.p[0]),s=pix(c.p[1])
   const den=(u-x)*(s-y)-(v-y)*(r-x)
   if(Math.abs(den)<1e-9)continue
   const left=Math.max(0,Math.ceil(Math.min(x,u,r))),right=Math.min(n-1,Math.floor(Math.max(x,u,r)))
   const top=Math.min(n-1,Math.floor(Math.max(y,v,s))),bottom=Math.max(0,Math.ceil(Math.min(y,v,s)))
   for(let j=bottom;j<=top;j++)for(let i=left;i<=right;i++){
     const l=((i-x)*(s-y)-(j-y)*(r-x))/den,m=((j-y)*(u-x)-(i-x)*(v-y))/den
     if(l<0||m<0||l+m>1)continue
     const index=j*n+i,d=a.q+(b.q-a.q)*l+(c.q-a.q)*m
     if((seen[index]!&bit)===0){seen[index]=seen[index]!|bit;full[region]=full[region]!+1}
     if(d>z[index]!){z[index]=d;owner[index]=region}
   }
 }
 const exterior=new Float64Array(12),perimeter=new Float64Array(12)
 let total=0
 for(let k=0;k<owner.length;k++){
   const q=owner[k]!
   if(q<0)continue
   ++total
   counts[q]=counts[q]!+1;xx[q]=xx[q]!+k%n;yy[q]=yy[q]!+Math.floor(k/n)
   for(const d of [1,-1,n,-n])if(owner[k+d]!==q){
     perimeter[q]=perimeter[q]!+1
     if(owner[k+d]===-1)exterior[q]=exterior[q]!+1
   }
 }
 const ratio=(a:number,b:number)=>a/Math.max(1,b)
 const surface=Array.from(full,(n,i)=>ratio(counts[i]!,n))
 const boundary=Array.from(perimeter,(p,i)=>ratio(exterior[i]!,p))
 const center=(i:number):Point=>[ratio(xx[i]!,counts[i]!)*2/n+1/n-1,ratio(yy[i]!,counts[i]!)*2/n+1/n-1]
 return {surface,boundary,center,counts,total}
}
