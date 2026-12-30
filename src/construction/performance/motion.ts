/** Test the two arm paths, the rigid key and both costumes in world
 * space. Use positive separation except for the planned finger meeting.
 * The planned load pairs with the key are checked on skin in inspect.ts. */
import {type V,dot,norm,dist} from '../space'
import {type Assembly,type Solid,placeSolid,plate} from '../contact/solids'
import {type Panels,panelTransit} from '../contact/motion'
import {matchPalm} from './correspondence'
import type {Performer} from './inspect'
export function sleeves(q:Assembly,p:Performer){
  const world=(s:Solid)=>placeSolid(s,p.place.world)
  const parts=q.arms.map(world)
  const left=parts.filter(s=>s.side==='left'),right=parts.filter(s=>s.side==='right')
  const key=parts.filter(s=>s.tag==='key')
  // Use wardrobe's sewn armhole division (the same part 0 used by
  // checkPanels). Arm patches 1 and 2 contain the working sleeves.
  // Keep them on the full garment for the partner's sweep.
  const base=q.top.pieces[0]!,indices=base.indices.filter((_,i)=>base.parts[Math.floor(i/3)]===0)
  if(!indices.length)throw Error('Missing torso patch')
  const chest=plate('torso','body',{pos:base.pos,indices,solid:indices.length})
  const cloth=[...q.body,...q.clothes].map(world)
  const self=[world(chest),...cloth.slice(1)]
  return {name:q.actor,left,right,key,cloth,self}
}
type Player=ReturnType<typeof sleeves>
type Pair=[Player,Player]
type Region='self'|'other arm'|'partner'|'hand to hand'|'free hand to key'|'forearms'|'grips'
type Meeting={normal:V}
function paths([a,b]:Pair,meeting:boolean){
  const panels:Panels<Region>[]=[]
  function add(actor:string,region:Region,left:Solid[],right:Solid[]){
    if(!left.length||!right.length)throw Error('Empty sweep in '+region)
    panels.push({actor,region,left,right})
  }
  if(!a.key.length||b.key.length)throw Error('Place one key on the incoming plate')
  for(const p of [a,b]){
    const arms=[...p.left,...p.right,...p.key]
    add(p.name,'self',arms,p.self)
    add(p.name,'partner',arms,p===a?b.cloth:a.cloth)
    add(p.name,'other arm',p.left,p.right)
    add(p.name,'free hand to key',p===a?p.left:p.right,a.key)
  }
  add(a.name,'grips',a.right,[...b.left,...b.right])
  add(b.name,'forearms',a.left,b.left)
  if(!meeting)add(a.name,'hand to hand',a.left,b.right)
  return panels
}
// For a fixed direction, projection of every material point is linear
// in time. If both endpoint gaps are nonnegative so is the intervening
// gap, even when the supporting points themselves change.
function plane([a,b]:Pair,normal:V){
  function maximum(parts:Solid[],sign:number){
    let furthest=-Infinity
    for(const s of parts){
      const {pos}=s.mesh()
      for(let j=0;j<pos.length;j+=3)
        furthest=Math.max(furthest,sign*dot(normal,[pos[j]!,pos[j+1]!,pos[j+2]!]))
    }
    return furthest
  }
  return -maximum(b.right,-1)-maximum(a.left,1)
}
export type IntervalEnd={pair:Pair,touch?:Meeting}
export function armTransit(a:IntervalEnd,b:IntervalEnd){
  const contact=b.touch??a.touch
  const left=paths(a.pair,!!contact),right=paths(b.pair,!!contact)
  const cache=new Map<Solid,[Solid,Solid]>()
  // Lists can share the same solid. Resolve each palm only once.
  for(const [i,p] of left.entries())for(const side of ['left','right'] as const){
    const q=right[i]![side]
    const x=p[side].slice(),y=q.slice()
    for(let j=0;j<x.length;j++){
      const s=x[j]!
      if(s.id!=='palm')continue
      const mapped=cache.get(s)??matchPalm(s,y[j]!)
      cache.set(s,mapped)
      x[j]=mapped[0];y[j]=mapped[1]
    }
    p[side]=x;right[i]![side]=y
  }
  const traces=panelTransit(left,right,[])
  let planeGaps:number[]|undefined
  if(contact){
    if(a.touch&&b.touch&&dist(a.touch.normal,b.touch.normal)>1e-9)throw Error('Use one separating direction over a contact interval')
    const n=norm(contact.normal)
    planeGaps=[plane(a.pair,n),plane(b.pair,n)]
  }
  const unresolved=traces.flatMap(q=>q.unresolved.map(label=>q.actor+' '+q.region+' '+label))
  if(planeGaps?.some(gap=>!(gap>=-1e-8)))unresolved.push('finger plane')
  return {traces,planeGaps,unresolved}
}
