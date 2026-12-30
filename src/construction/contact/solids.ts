/** Named collision geometry before projection. Build a triangle tree
 * only for a pair whose boxes overlap, in one common coordinate frame. */
import {type V,dist} from '../space'
import {type Surface,loft,unit,type Place} from '../handoff/geometry'
import {boundsOf,indexedCrossings,extents,overlaps,panelCollider,crossingLines,type Skin} from '../handoff/collisions'
import type {Stage} from '../life/model'
import {headSkin,type Portrait} from './head'
import {wardrobe} from '../life/wardrobe'
import type {Costume} from '../winding/tailor'
import type {workingHands} from '../winding/print'
import type {Placement} from '../travel/course'

export type Box={lo:V,hi:V}
type Tag='head'|'body'|'arm'|'key'|'boot'|'leg'|'coat'|'tail'|'knot'|'belt'
type Shape=Skin&{part?:(index:number)=>string}
export type Solid=Box&{id:string,tag:Tag,mesh:()=>Shape,side?:string}
type Sections=ReturnType<typeof workingHands>['sections']
export function block(id:string,tag:Tag,s:Surface,side?:string):Solid{
  let cache:Shape|undefined
  return {id,tag,side,...extents(s),mesh(){
    if(!cache){
      const {xyz,faces}=loft(s)
      cache={pos:Float64Array.from(xyz.flat()),indices:Uint32Array.from(faces,i=>i*3),solid:faces.length}
    }
    return cache
  }}
}
export function plate(id:string,tag:Tag,s:Shape):Solid{
  const box=boundsOf(s)
  return {id,tag,...box,mesh:()=>s}
}
export function transformed(box:Box,world:Place){
  const lo:V=[Infinity,Infinity,Infinity],hi:V=[-Infinity,-Infinity,-Infinity]
  for(let i=0;i<8;i++){
    const pt=world([(i&1?box.lo:box.hi)[0],(i&2?box.lo:box.hi)[1],(i&4?box.lo:box.hi)[2]])
    for(let j=0;j<3;j++){lo[j]=Math.min(lo[j]!,pt[j]!);hi[j]=Math.max(hi[j]!,pt[j]!)}
  }
  return {lo,hi}
}
export function placeSolid(q:Solid,world:Place):Solid{
  let cache:Shape|undefined
  return {...q,...transformed(q,world),mesh(){
    if(cache)return cache
    const s=q.mesh(),src=s.pos,pos=new Float64Array(src.length)
    for(let i=0;i<src.length;i+=3){
      const v=world([src[i]!,src[i+1]!,src[i+2]!])
      pos[i]=v[0];pos[i+1]=v[1];pos[i+2]=v[2]
    }
    return cache={pos,solid:s.solid,indices:s.indices,part:s.part}
  }}
}
const trees=new WeakMap<Solid,ReturnType<typeof panelCollider>>()
function tree(q:Solid){
  let b=trees.get(q)
  if(!b){
    const {pos,indices,solid}=q.mesh()
    b=panelCollider(q.id,'key',{pos,indices:indices.subarray(0,solid),parts:new Uint16Array(0)})
    trees.set(q,b)
  }
  return b
}
export type Hit={actor:string,side:string,part:string,object:string,at:V,space?:'world'}
export function contactLines(a:Solid,b:Solid){
  return overlaps(a,b)?crossingLines(a.mesh(),tree(b)):[]
}
export function touching(a:Solid,b:Solid){
  if(!overlaps(a,b))return
  const reverse=b.tag==='head'&&a.tag!=='head'
  const [one,two]=reverse?[b,a]:[a,b]
  const skin=one.mesh()
  const hit=indexedCrossings(skin,[tree(two)])[0]
  if(hit)return {part:skin.part?.(hit.triangle)??one.id,object:two.id,at:hit.at}
}
/** Include small objects entirely inside the skull, where no edge emerges
 * through the cheek. The central ball is inside both fitted crania. */
export function coreHit(surface:Solid,center:V,radius:number){
  let lower=0
  for(let j=0;j<3;j++)lower+=Math.max(0,surface.lo[j]!-center[j]!,center[j]!-surface.hi[j]!)**2
  if(lower>=radius*radius)return
  const {pos}=surface.mesh()
  for(let i=0;i<pos.length;i+=3){
    const p:V=[pos[i]!,pos[i+1]!,pos[i+2]!]
    if(dist(p,center)<radius)return p
  }
}
export function assembly(v:Stage,role:Portrait,costume:Costume,hands:Sections){
  const head=headSkin(role),top=wardrobe(v,unit,p=>p,1,'both',true,head)
  const headPart=plate('head','head',head)
  const body=top.pieces.map((q,i)=>plate(['upper coat','collar','pin'][i]??q.surfaces[0]!.name,'body',q))
  const arms=(['left','right','key'] as const).flatMap(side=>
    hands[side].map(s=>block(s.name,side==='key'?'key':'arm',s,side)))
  const clothes=costume.surfaces.map(({part:s})=>{
    const k=s.name,side=k.split('-')[0]
    if(side==='left'||side==='right')return block(k,k.endsWith('-trouser')?'leg':'boot',s,side)
    if(k.startsWith('ribbon-'))return block(k,'tail',s)
    if(k==='knot')return block(k,'knot',s)
    if(['apron','coat-skirt','pocket','mark'].includes(k))return block(k,'coat',s)
    return block(k,'belt',s)
  })
  const all=[headPart,...body,...arms,...clothes]
  // Exclude just the first row sewn under the jacket. The entire lower
  // panel remains active against the thighs, gloves and loose panels.
  const skirt=costume.surfaces.find(({part})=>part.name==='coat-skirt')?.part
  const free=skirt&&block(skirt.name,'coat',{...skirt,rows:skirt.rows.slice(1)})
  const center=role.seat.point([0,.042,-.079])
  return {all,top,head:headPart,body,arms,clothes,free,center,actor:v.job.actor,drop:top.collarDrop}
}
export type Assembly=ReturnType<typeof assembly>
export function checkDress(q:Assembly){
  const {all,body,clothes,arms,head,free,actor}=q
  const hits:Hit[]=[]
  const by=(kind:Tag)=>clothes.filter(s=>s.tag===kind)
  const tails=by('tail'),coats=by('coat'),boots=by('boot'),legs=by('leg')
  let pairs=0,narrow=0
  function test(a:Solid,b:Solid){
    pairs++
    if(!overlaps(a,b))return
    narrow++
    const hit=touching(a,b)
    if(hit)hits.push({actor,side:a.side??a.tag,...hit})
    else if(a.tag==='head'){
      const inside=coreHit(b,q.center,.20)
      if(inside)hits.push({actor,side:'head',part:'skull core',object:b.id,at:inside})
    }
  }
  for(const p of all)if(p!==head)test(head,p)
  for(const s of boots){
    for(const b of boots)if(s.side==='left'&&b.side==='right')test(s,b)
    for(const b of legs)if(b.side!==s.side)test(s,b)
    for(const b of [...arms,...coats,...body,...by('belt'),...by('knot')])test(s,b)
  }
  for(const [i,s]of tails.entries()){
    for(const b of [...arms,...body,...clothes])if(b.tag!=='knot'&&b.tag!=='tail')test(s,b)
    for(const b of tails.slice(i+1))test(s,b)
  }
  for(const [i,s]of coats.entries()){
    for(const b of [...legs,...by('belt')])test(s,b)
    for(const b of body)test(s.id==='coat-skirt'?free!:s,b)
    for(const b of coats.slice(i+1))test(s,b)
  }
  return {hits,pairs,narrow}
}
export function partners(a:Assembly,b:Assembly,at:Placement,bt:Placement){
  const hits:Hit[]=[]
  let pairs=0,narrow=0
  const other=b.all.map(s=>placeSolid(s,p=>at.local(bt.world(p))))
  const primary=new Set<Tag>(['boot','head','coat','knot','tail'])
  for(const x of a.all)for(const y of other){
    if(!primary.has(x.tag)&&!primary.has(y.tag))continue
    pairs++
    if(!overlaps(x,y))continue
    narrow++
    const hit=touching(x,y)
    if(hit)hits.push({actor:a.actor,side:x.side??x.tag,part:x.id,object:b.actor+'/'+y.id,space:'world',at:at.world(hit.at)})
    else if(x.tag==='head'||y.tag==='head'){
      const h=x.tag==='head'?coreHit(y,a.center,.20):coreHit(x,at.local(bt.world(b.center)),.20)
      if(h)hits.push({actor:a.actor,side:x.side??x.tag,part:x.id,object:b.actor+'/'+y.id,space:'world',at:at.world(h)})
    }
  }
  return {hits,pairs,narrow}
}
