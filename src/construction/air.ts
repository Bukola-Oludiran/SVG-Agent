/** Measure the smallest gap between two complete projected shapes. Work
 * directly on the triangles, including a projected overlap with no shared
 * vertex. Do not infer a visible channel through a third shape or subtract
 * line width. A zero gap can be a deliberate, strong overlap. */
import {z} from 'zod'
import {placement, type P, det, lerp2, distance2, clamp} from './space'
import type {Face} from './visibility'
const name=z.string().regex(/^[a-z][a-zA-Z0-9-]{0,135}\*?$/)
const group=z.union([name,z.array(name).min(1).max(24)])
export const gapSchema=z.object({
  id:placement.id, from:group,to:group, minPercent:z.number().finite().min(0).max(100),
}).strict()
export const gapSet=z.array(gapSchema).max(16).refine(a=>new Set(a.map(g=>g.id)).size===a.length,'Give each gap a different id')
export type GapRequest=z.input<typeof gapSchema>
export type GapResult={id:string;minPercent:number;within:boolean;percent:number;px:number;a:P;b:P;first:string;second:string}
type Box=Pick<Face,'lo'|'hi'>
type Node=Box & {left?:Node;right?:Node;leaves?:Face[];length:number}
const join=(fs:Face[]):Node=>{
  const lo:P=[Infinity,Infinity],hi:P=[-Infinity,-Infinity]
  for(const f of fs){
    for(const i of [0,1] as const){
      lo[i]=Math.min(lo[i],f.lo[i])
      hi[i]=Math.max(hi[i],f.hi[i])
    }
  }
  const base={lo,hi,length:fs.length}
  if(fs.length<=6)return {...base,leaves:fs}
  const i=hi[0]-lo[0]>hi[1]-lo[1]?0:1
  fs.sort((a,b)=>a.lo[i]+a.hi[i]-b.lo[i]-b.hi[i])
  const half=Math.floor(fs.length/2)
  return {...base,left:join(fs.slice(0,half)),right:join(fs.slice(half))}
}
function boxDist(a:Box,b:Box){
  const x=Math.max(0,a.lo[0]-b.hi[0],b.lo[0]-a.hi[0])
  const y=Math.max(0,a.lo[1]-b.hi[1],b.lo[1]-a.hi[1])
  return x*x+y*y
}
const fits=(p:P,f:Face)=>{
 const [a,b,c]=f.tri
 const s=f.area>0?1:-1
 return det(a.p,b.p,p)*s>=0&&det(b.p,c.p,p)*s>=0&&det(c.p,a.p,p)*s>=0
}
function nearest(p:P,a:P,b:P):P{
 const x=b[0]-a[0],y=b[1]-a[1]
 return lerp2(a,b,clamp(((p[0]-a[0])*x+(p[1]-a[1])*y)/(x*x+y*y||1)))
}
function contact(a:P,b:P,c:P,d:P):P|undefined{
 const x=det(a,b,c),y=det(a,b,d)
 if(x*y>0||x===y||det(c,d,a)*det(c,d,b)>0)return
 return lerp2(c,d,x/(x-y))
}
export function readGaps(faces:Face[],requests:GapRequest[],size:number){
 const byId=new Map<string,Face[]>()
 for(const f of faces){
    if(Math.abs(f.area)<1e-13)continue
    const group=byId.get(f.id)
    if(group)group.push(f)
    else byId.set(f.id,[f])
 }
 let budget=1400000,leafBudget=510000
 const cache=new Map<string,Node>()
 function tree(names:string|string[]){
   const labels=[names].flat()
   const ids=Array.from(byId.keys()).filter(id=>labels.some(k=>k.endsWith('*')?id.startsWith(k.slice(0,-1)):id===k))
   if(!ids.length)throw Error('No projected surface for gap group '+labels.join(', ')+'. Check the surfaces list.')
   const key=ids.join('|')
   let t=cache.get(key)
   if(!t){
     const fs=ids.flatMap(id=>byId.get(id)!)
     if((leafBudget-=fs.length)<0)throw Error('Measure fewer gap groups at once.')
     t=join(fs)
     cache.set(key,t)
   }
   return t
 }
 return gapSet.parse(requests).map(r=>{
    let best=Infinity,hit:GapResult|undefined
    function compare(u:P,v:P,f:Face,g:Face){
       const d=distance2(u,v)
       if(d*d>=best)return
       best=d*d
       const percent=50*d
       hit={id:r.id,minPercent:r.minPercent,within:percent+1e-9>=r.minPercent,percent,px:d*size/2,a:u,b:v,first:f.id,second:g.id}
    }
    function check(f:Face,g:Face){
       if(boxDist(f,g)>=best)return
       if(--budget<0)throw Error('Use smaller groups for this gap.')
       const a=f.tri[0].p,b=g.tri[0].p
       if(fits(a,g))return compare(a,a,f,g)
       if(fits(b,f))return compare(b,b,f,g)
       for(let i=0;i<3;i++){
          const u=f.tri[i]!.p,v=f.tri[(i+1)%3]!.p
          for(let j=0;j<3;j++){
             const p=g.tri[j]!.p,q=g.tri[(j+1)%3]!.p
             const cross=contact(u,v,p,q)
             if(cross)return compare(cross,cross,f,g)
             compare(u,nearest(u,p,q),f,g)
             compare(nearest(p,u,v),p,f,g)
          }
       }
    }
    function visit(x:Node,y:Node){
       if(boxDist(x,y)>=best)return
       if(--budget<0)throw Error('Use smaller groups for this gap.')
       if(x.leaves&&y.leaves){
         for(const f of x.leaves)for(const g of y.leaves)check(f,g)
         return
       }
       const first=!x.leaves&&(!!y.leaves||x.length>y.length)
       const [a,b,c]=first?[x.left!,x.right!,y]:[y.left!,y.right!,x]
       const [close,far]=boxDist(a,c)<=boxDist(b,c)?[a,b]:[b,a]
       if(first){visit(close,c);visit(far,c)}
       else {visit(c,close);visit(c,far)}
    }
    visit(tree(r.from),tree(r.to))
    if(!hit)throw Error('No surface pair for '+r.id)
    return hit as GapResult
 })
}
