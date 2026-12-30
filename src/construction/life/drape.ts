import {dot,sub,lerp} from '../space'
import {safe} from './cues'
import {type Member,type Stage} from './model'
import {type P,type Pen,strip,dp,unit,plus,steps} from './ink'

/** Work in screen distance along a projected limb. Positive offsets
 * follow its left normal. In screen Y-down this has the opposite
 * sign to eye × axis in three dimensions. */
export function cloth(v:Stage,q:Member){
  const {pt}=v
  const axis=strip(pt(q.b),pt(q.c))
  const direction=dp(axis.n,unit(pt(q.section.normal)))>0?1:-1
  const w=(t:number,side:number)=>q.radii(side*direction,t)*100
  const near=dot(q.section.axis,v.eye)
  const aft=dot(safe(sub(q.b,q.a)),v.eye)
  const upper=strip(pt(q.a),pt(q.b))
  const turn=dp(axis.x,upper.n),fold=turn<0?-1:1
  const angle=dp(axis.x,upper.x)
  const facing=dp(unit(pt(q.front)),upper.n)>0?1:-1
  const along=dp(unit(pt(q.along)),axis.n)>0?1:-1
  const edge=(t:number,side:number,ease=0)=>axis.at(t,side*(w(t,side)+ease))
  return {v,q,w,axis,upper,near,aft,fold,angle,facing,along,edge}
}
export type Cloth=ReturnType<typeof cloth>

/** A transverse seam bows towards the end of a receding limb.
 * Use true view direction, rather than always making the top oval visible. */
export function roll(g:Pen,a:P,b:P,r1:number,r2:number,z:number,color:string,hue:string,weight=1.7){
  const {c,area,line,brush}=g
  const u=strip(a,b)
  const at=(t:number,x:number)=>{
    const w=lerp(r1,r2,t)
    return plus(u.at(t,x*w),u.x,-z*w*Math.sqrt(Math.max(0,1-x*x))*.78)
  }
  const edge=(t:number,reverse=false)=>steps(9,j=>at(t,(2*j-1)*(reverse?-1:1)))
  let p=''
  // The band is open. The trouser leg or forearm passes through it.
  // A filled end cap would amputate that part in an elevated view.
  p+=area([...edge(0),...edge(1,true)],color,weight,.631)
  if(c.detail){
    p+=brush(edge(.188),1.23,c.flat?hue:c.ink)
    if(c.flat)p+=area([at(0,.64),at(0,.987),at(1,.987),at(1,.686)],hue,0,.296)
    p+=line(edge(1),weight*.806)
  }
  return {at,art:p}
}
export function roundEnd(l:ReturnType<typeof strip>,t:number,r:number,dir:number,elongate=1,n=6){
  return steps(n,u=>plus(l.at(t,-dir*Math.cos(Math.PI*u)*r),l.x,Math.sin(Math.PI*u)*dir*r*elongate))
}

/** Project 3D volumes, then take the outline of the opaque volume.
 * Useful for a thumb pad or a turned shoe where contours trade sides. */
export function shell(points:P[]){
  const sorted=points.slice().sort((a,b)=>a[0]-b[0]||a[1]-b[1])
  const half=(seq:P[])=>{
    const out:P[]=[]
    for(const p of seq){
      while(out.length>1){
        const a=out[out.length-2]!,b=out[out.length-1]!
        if((b[0]-a[0])*(p[1]-a[1])>(p[0]-a[0])*(b[1]-a[1]))break
        out.pop()
      }
      out.push(p)
    }
    return out.slice(0,-1)
  }
  return [...half(sorted),...half(sorted.reverse())]
}
export function padded(p:P,r:number){
  return steps(10,t=>[p[0]+r*Math.cos(2*Math.PI*t),p[1]+r*Math.sin(2*Math.PI*t)] as P).slice(0,-1)
}
export function brushedTube(g:Pen,pts:P[],w:number[],paint:string,weight=1.124){
  const {area}=g
  const profile=(sgn:number)=>pts.map((p,i)=>plus(p,strip(pts[Math.max(0,i-1)]!,pts[Math.min(i+1,pts.length-1)]!).n,sgn*w[i]!))
  const n=pts.length-1
  if(strip(pts[0]!,pts[n]!).d<w[0]!*2){
    return area(shell(pts.flatMap((p,i)=>padded(p,w[i]!))),paint,weight)
  }
  const a=strip(pts[0]!,pts[1]!),b=strip(pts[n-1]!,pts[n]!)
  const start=roundEnd(a,0,w[0]!,-1,.761,5),end=roundEnd(b,1,w[n]!,1,.861,5)
  return area([...start,...profile(-1).slice(1,-1),...end,...profile(1).reverse().slice(1,-1)],paint,weight,.771)
}
