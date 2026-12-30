/** Resolve occlusion before inking. Each exposed piece can contribute
 * several disjoint islands. A covered lens or pin contributes no paths. */
import {X,Y,Z,type P} from '../space'
import {type PlateView,exposure} from '../life/head-depth'
import {deposit,trace} from '../life/head-trace'
import type {Finish,Skin,Paint} from './form'

type Edges=Map<number,number>
const ink='#12132f'
type SurfaceInk={id:Paint,outline:Edges,inks:Map<string,Edges>,area:number}
const colour=(value:string)=>value.startsWith('@')?'url(#'+value.slice(1)+')':value

export function printForm(skins:Skin[],pass:Finish,density:number){
  const pieces=skins.map(s=>s.mesh),view={x:X,y:Y,z:Z}
  const triangles=pieces.reduce((n,s)=>n+s.solid/3,0)
  const {camera}=exposure({view,pieces,trails:[],triangles},density,false)
  const marks=skins.map(({id}):SurfaceInk=>({id,outline:new Map(),inks:new Map(),area:0}))
  const sites=visibleSites(camera,marks)
  const plate=separate(camera,marks,pass)
  const silhouette=trace(plate,camera,.23,.022)
  const hits:Record<string,number>={}
  for(const key of marks)hits[key.id.name]=(hits[key.id.name]??0)+key.area
  const art=compose({pass,marks,camera},silhouette)
  return {art,hits,triangles,silhouette,sites}
}

/** Test against the geometry before tracing it. A raised wing may cover
 * the exact pivot. Search out from it for a clear area of the same metal. */
function visibleSites(camera:PlateView,marks:SurfaceInk[]){
  const sites:Record<string,P>={}
  for(const [i,{id}] of marks.entries()){
    if(!id.probe)continue
    const p=site(camera,id.probe,i+1)
    if(p)sites[id.name]=p
  }
  return sites
}

function site({ids,w,h,scale,ox,oy}:PlateView,[x,y]:P,id:number):P|undefined{
  const cx=Math.round(x*scale/100+ox),cy=Math.round(y*scale/100+oy)
  const r=Math.ceil(.018*scale),reach=Math.ceil(.19*scale)
  const inside=(i:number)=>ids[i]===id&&ids[i+r]===id&&ids[i-r]===id&&ids[i+w*r]===id&&ids[i-w*r]===id
  function ring(d:number):P|undefined{
    const steps=Math.max(1,Math.ceil(d*3))
    for(let k=0;k<steps;k++){
      const u=cx+Math.round(d*Math.cos(k*2*Math.PI/steps))
      const v=cy+Math.round(d*Math.sin(k*2*Math.PI/steps))
      if(u<r||v<r||u>=w-r||v>=h-r)continue
      if(inside(u+v*w))return [(u-ox)*100/scale,(v-oy)*100/scale]
    }
  }
  for(let d=0;d<=reach;d+=2){
    const p=ring(d)
    if(p)return p
  }
}

function separate(camera:PlateView,marks:SurfaceInk[],pass:Finish){
  const {ids,n,w}=camera,outer:Edges=new Map()
  const inks=classify(camera,marks,pass)
  const delta=[-w,1,w,-1]
  const edge=(a:number,pos:number,dir:number)=>{
    const b=a+delta[dir]!
    const ink=marks[ids[a]!-1]!
    if(!ids[b])deposit(outer,pos,dir)
    if(ids[a]!==ids[b])deposit(ink.outline,pos,dir)
    if(inks[a]!==inks[b]&&inks[a])deposit(inks[a]!,pos,dir)
  }
  for(let i=w;i<n-w;i++){
    if(!ids[i])continue
    edge(i,i,0)
    edge(i,i+1,1)
    edge(i,i+w+1,2)
    edge(i,i+w,3)
  }
  return outer
}

function classify(camera:PlateView,marks:SurfaceInk[],pass:Finish){
  const {ids,n,nx,ny,nz}=camera
  const inks=Array<Edges|undefined>(n)
  for(let i=0;i<n;i++){
    const form=ids[i]!
    if(!form)continue
    const face=marks[form-1]!
    face.area++
    if(!face.id.pattern||pass==='silhouette'||pass==='lines')continue
    const color=face.id.pattern(nx[i]!,ny[i]!,pass==='color'?nz[i]!:.5)
    if(!color||color===face.id.base)continue
    if(!face.inks.has(color))face.inks.set(color,new Map())
    inks[i]=face.inks.get(color)
  }
  return inks
}

function path(d:string,fill:string,width:number){
  const c=colour(fill)
  return d?'<path d="'+d+'" fill="'+c+'" stroke="'+c+'" stroke-width="'+width+'"/>':''
}

function outline(d:string,width:number){
  if(!d||!width)return ''
  return '<path d="'+d+'" fill="none" stroke="'+ink+'" stroke-width="'+width+'"/>'
}

type Layout={pass:Finish,marks:SurfaceInk[],camera:PlateView}
function compose(layout:Layout,d:string){
  const {marks,pass}=layout
  const mask=path(d,pass==='lines'?'#fffdf6':ink,1.13)
  if(pass==='silhouette')return mask
  return mask+marks.map(m=>piece(m,layout)).join('')+outline(d,1.14)
}

function piece(m:SurfaceInk,{camera,pass}:Layout){
  const {name,base,weight,tag}=m.id
  const d=trace(m.outline,camera,.204,.016)
  let art=pass==='lines'?'':path(d,base,.29)
  for(const [tone,edges] of m.inks)art+=path(trace(edges,camera,.178,.015),tone,.114)
  const label=tag??name
  return '<g data-part="'+label+'">'+art+outline(d,weight??.82)+'</g>'
}
