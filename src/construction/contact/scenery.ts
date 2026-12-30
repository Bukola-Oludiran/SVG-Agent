/** A stage is a set of finite bearing surfaces and solid obstacles.
 * All measurements are in set coordinates. A painted background has
 * no collider unless the director supplies a physical placement. */
import {type V,add,sub,dist,mix,turn,Z,Y,clamp} from '../space'
import type {Placement} from '../travel/course'
import {sole,type Legs} from '../winding/step'
import type {LifeSide} from '../life/cues'
import {type Solid,type Box,type Hit,transformed} from './solids'
import {violation} from './rules'

export type Deck={name:string,top:number,depth:number,edge:number}
export type Barrier={name:string,frame:Placement}&(
  {kind:'arch',inner:number,outer:number,half:number}|
  {kind:'box',size:V})
export type SetParts={floor:(p:V)=>Deck|undefined,ceiling:number,walls:Barrier[]}
export type PrintMark={side:LifeSide,pad:V,yaw:number,i:number}
export function assertWall(w:Barrier){
  const valid=(k:number)=>Number.isFinite(k)&&k>0
  const dimensions=w.kind==='box'?w.size.length===3&&w.size.every(valid):
    w.kind==='arch'&&[w.inner,w.outer,w.half].every(valid)&&w.inner<w.outer
  if(!dimensions||!w.name||![...w.frame.p,w.frame.yaw].every(Number.isFinite))
    throw Error('Invalid obstacle '+w.name)
}
const nearest=(a:number,b:number)=>Math.max(0,a,-b)
const farthest=(a:number,b:number)=>Math.max(Math.abs(a),Math.abs(b))
/** Signed conservative separation of a box from an obstacle. A negative
 * result only requests the actual triangle test. */
export function separation(w:Barrier,{lo:a,hi:b}:Box){
  if(w.kind==='box')return Math.max(...w.size.map((s,i)=>Math.max(a[i]!,-b[i]!)-s/2))
  const high=Math.hypot(farthest(a[0],b[0]),farthest(a[1],b[1]))
  const low=Math.hypot(nearest(a[0],b[0]),nearest(a[1],b[1]))
  return Math.max(w.inner-high,low-w.outer,Math.max(a[2],-b[2])-w.half)
}
function clip(path:V[],axis:number,cap:number,sign:number){
  const out:V[]=[]
  if(!path.length)return out
  let a=path[path.length-1]!
  for(const b of path){
    const da=sign*a[axis]!-cap,db=sign*b[axis]!-cap
    if((da<0)!==(db<0))out.push(mix(a,b,da/(da-db)))
    if(db<0)out.push(b)
    a=b
  }
  return out
}
const eps=1e-7
/** Exact test against a finite slab or hollow circular rim. Clip before
 * evaluating radius. This also catches edges whose ends both miss. */
export function cutsWall(w:Barrier,tri:V[]){
  assertWall(w)
  if(tri.length!==3||!tri.every(v=>v.every(Number.isFinite)))throw Error('Check obstacle triangle')
  let path=tri
  if(w.kind==='box'){
    for(const [i,s] of w.size.entries())for(const dir of [-1,1])path=clip(path,i,s*.5-eps,dir)
    if(path.length)return path.reduce((sum,p)=>add(sum,p,1/path.length),[0,0,0] as V)
    return
  }
  for(const dir of [-1,1])path=clip(path,2,w.half-eps,dir)
  if(!path.length)return
  const r=(p:V)=>Math.hypot(p[0],p[1])
  let outer=path[0]!,inner=outer,lo=0,hi=0
  for(const [i,p]of path.entries()){
    if(r(p)>r(outer))outer=p
    const q=path[(i+1)%path.length]!,u=sub(q,p),a=p[0]*q[1]-p[1]*q[0]
    if(a>1e-12)hi++
    if(a< -1e-12)lo++
    const k=clamp(-(u[0]*p[0]+u[1]*p[1])/Math.max(1e-24,u[0]**2+u[1]**2))
    const v=mix(p,q,k)
    if(r(v)<r(inner))inner=v
  }
  if(r(outer)<=w.inner+eps)return
  if((hi>0)!==(lo>0)){
    const a=path[0]!
    for(let i=1;i+1<path.length;i++){
      const u=sub(path[i]!,a),v=sub(path[i+1]!,a),d=u[0]*v[1]-u[1]*v[0]
      if(Math.abs(d)<1e-14)continue
      const h=(a[1]*v[0]-a[0]*v[1])/d,k=(a[0]*u[1]-a[1]*u[0])/d
      if(h>=-eps&&k>=-eps&&h+k<=1+eps){inner=add(add(a,u,h),v,k);break}
    }
  }
  if(r(inner)>=w.outer-eps)return
  const target=(Math.max(w.inner,r(inner))+Math.min(w.outer,r(outer)))/2
  let a=0,b=1
  for(let i=0;i<28;i++){
    const m=(a+b)*.5
    if(r(mix(inner,outer,m))<target)a=m
    else b=m
  }
  return mix(inner,outer,(a+b)*.5)
}
export function against(w:Barrier,object:Solid,place:Placement){
  assertWall(w)
  const local=(p:V)=>w.frame.local(place.world(p))
  const gap=separation(w,transformed(object,local))
  if(gap>=0)return {gap,at:undefined}
  const {pos,indices,solid}=object.mesh()
  const read=(k:number)=>{
    const i=indices[k]!
    return local([pos[i]!,pos[i+1]!,pos[i+2]!])
  }
  for(let j=0;j<solid;j+=3){
    const p=cutsWall(w,[read(j),read(j+1),read(j+2)])
    if(p)return {gap,at:w.frame.world(p)}
  }
  return {gap:0,at:undefined}
}
/** A toe roll and a heel strike have different material points. Inspect
 * the actual heel and outsole, including the far corners of the welt. */
export function footing(actor:string,objects:Solid[],place:Placement,feet:Legs,prints:PrintMark[],set:SetParts){
  const hits:Hit[]=[],faults:string[]=[]
  const fail=(s:Solid,object:string,at:V)=>hits.push({actor,side:s.side??s.tag,part:s.id,object,at,space:'world'})
  const support:{side:string,part:string,print:number,surface:string,gap:number,slip:number,edge:number,at:V}[]=[]
  let lowest=Infinity,airGap=Infinity,nearRim=Infinity,solePoints=0,checks=0
  if(!Number.isFinite(set.ceiling))throw Error('Choose a finite deck height limit')
  function floor(point:V){
    const d=set.floor(point)
    if(d&&(!d.name||!Number.isFinite(d.edge)||!Number.isFinite(d.top)||d.top>set.ceiling+eps||
      !(d.depth>0&&Number.isFinite(d.depth))))throw Error('Invalid bearing surface '+d.name)
    return d
  }
  for(const p of objects){
    for(const w of set.walls){
      const q=against(w,p,place)
      checks++
      if(w.kind==='arch')nearRim=Math.min(nearRim,q.gap)
      if(q.at)fail(p,w.name,q.at)
    }
    if(p.tag!=='boot'&&place.p[1]+p.lo[1]>set.ceiling+eps)continue
    const {pos}=p.mesh()
    const foot=p.tag==='boot'?feet[p.side as LifeSide]:undefined
    for(let i=0;i<pos.length;i+=3){
      const point=place.world([pos[i]!,pos[i+1]!,pos[i+2]!])
      const slab=floor(point)
      if(foot)solePoints++
      if(!slab||slab.edge<0)continue
      const gap=point[1]-slab.top
      if(foot){
        lowest=Math.min(lowest,gap)
        if(foot.ground==='air')airGap=Math.min(airGap,gap)
      }
      if(gap< -eps&&gap> -slab.depth-eps){fail(p,slab.name,point);break}
    }
  }
  for(const side of ['left','right'] as const){
    const foot=feet[side]
    if(foot.ground==='air')continue
    const q=prints.find(p=>p.side===side)
    if(!q)throw Error('No support mark for the '+side+' boot')
    const ends=foot.ground==='flat'?['heel','toe'] as const:[foot.ground] as const
    for(const end of ends){
      const ideal=add(q.pad,turn(Z,Y,q.yaw),sole[end])
      const part=side+'-'+(end==='heel'?'heel':'outsole')
      const pad=objects.find(o=>o.id===part)
      if(!pad)throw Error('Missing sole '+part)
      const {pos}=pad.mesh()
      let at:V|undefined,best=Infinity
      for(let i=0;i<pos.length;i+=3){
        const p:V=[pos[i]!,pos[i+1]!,pos[i+2]!],error=dist(p,foot[end])
        if(error<best){at=place.world(p);best=error}
      }
      if(!at||best>eps)throw Error('Sole and pivot disagree on '+part)
      const slab=floor(at)
      if(!slab||slab.edge< -eps){faults.push(side+' '+end+' has no support');continue}
      const gap=at[1]-slab.top,slip=dist(at,ideal)
      // The stance supplies a binary support flag. No force is inferred.
      const why=violation({kind:'support',gap,slip,load:1})
      if(why)faults.push(side+' '+end+' '+why)
      support.push({side,part:end,print:q.i,surface:slab.name,gap,slip,edge:slab.edge,at})
    }
  }
  if(airGap< -eps)faults.push('Recovery foot penetrates the ground')
  const read=(n:number)=>Number.isFinite(n)?n:null
  return {hits,faults,support,checks,solePoints,lowest:read(lowest),airGap:read(airGap),rimBound:read(nearRim)}
}
