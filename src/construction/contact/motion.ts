/** Optional checks on the moving surfaces at a close pass. Keep matching
 * material points on two consecutive poses. A positive result applies to
 * their straight paths only. Restart at a cut or change of topology. */
import type {V} from '../space'
import type {Place} from '../handoff/geometry'
import {plate,placeSolid,transformed,type Solid,type Box,type Assembly} from './solids'
import {separation,assertWall,type Barrier} from './scenery'
import {certifyMotion} from './chord'

const id=(v:V)=>v
const join=(a:Box,b:Box):Box=>({lo:a.lo.map((x,i)=>Math.min(x,b.lo[i]!)) as V,hi:a.hi.map((x,i)=>Math.max(x,b.hi[i]!)) as V})
function gap(a:Box,b:Box){
  let d=0
  for(let k=0;k<3;k++)d=Math.max(d,a.lo[k]!-b.hi[k]!,b.lo[k]!-a.hi[k]!)
  return d
}
// Each omitted triangle has more than this much separation on at least one axis.
const slack=.001
function select(a:Solid,b:Solid,box:Box,cranium:boolean){
  // Face order is fixed for a loft. The jaw is the named cranium
  // surface. Eyelashes and lip lines can have changing tessellation.
  const p=a.mesh(),q=b.mesh(),pos:number[]=[],end:number[]=[]
  if(a.id!==b.id||a.tag!==b.tag)throw Error('Moving surfaces changed order')
  let count=0
  const error=()=>Error('Check moving topology '+a.id)
  if(!cranium&&p.solid!==q.solid)throw error()
  const jaw=(name?:string)=>name?.endsWith('-cranium')
  for(let i=0;i<p.solid;i+=3){
    if(cranium&&!jaw(p.part!(i/3)))continue
    if(cranium&&p.part!(i/3)!==q.part!(i/3))throw error()
    count++
    let keep=true
    const u=p.indices[i]!,v=p.indices[i+1]!,w=p.indices[i+2]!
    if(u!==q.indices[i]||v!==q.indices[i+1]||w!==q.indices[i+2])throw Error('Topology changed on '+a.id)
    for(let k=0;k<3;k++){
      const x=u+k,y=v+k,z=w+k
      if(Math.max(p.pos[x]!,p.pos[y]!,p.pos[z]!,q.pos[x]!,q.pos[y]!,q.pos[z]!)<box.lo[k]!-slack||
        Math.min(p.pos[x]!,p.pos[y]!,p.pos[z]!,q.pos[x]!,q.pos[y]!,q.pos[z]!)>box.hi[k]!+slack){keep=false;break}
    }
    if(keep)for(const j of [u,v,w]){
      pos.push(p.pos[j]!,p.pos[j+1]!,p.pos[j+2]!)
      end.push(q.pos[j]!,q.pos[j+1]!,q.pos[j+2]!)
    }
  }
  if(!count)throw error()
  if(cranium){
    let n=0
    for(let i=0;i<q.solid;i+=3)if(jaw(q.part!(i/3)))n++
    if(count!==n)throw error()
  }
  if(!pos.length)return
  const indices=Uint32Array.from({length:pos.length/3},(_,j)=>j*3)
  const frame=(v:number[])=>({world:id,segments:[plate(a.id,a.tag,{pos:Float64Array.from(v),indices,solid:indices.length})]})
  return [frame(pos),frame(end)] as const
}
export const panelTests=['boots','collar','hem','sash','skirt','walls'] as const
export type PanelTest=typeof panelTests[number]

export function selectedPanels(choice:string):PanelTest[]{
  if(choice==='all')return [...panelTests]
  const tests=choice.split(',').map(k=>k.trim())
  if(new Set(tests).size!==tests.length||!tests.every(k=>panelTests.some(q=>q===k)))
    throw Error('Use --swept all or a comma-separated selection from '+panelTests.join(', '))
  return tests as PanelTest[]
}

export type Panels<R extends string=PanelTest>={actor:string,region:R,left:Solid[],right:Solid[]}
export function motionPanels(u:Assembly,world:Place,tests:readonly PanelTest[]){
  const frames:Panels[]=[]
  const cache=new Map<Solid,Solid>()
  function place(piece:Solid){
    let v=cache.get(piece)
    if(!v){v=placeSolid(piece,world);cache.set(piece,v)}
    return v
  }
  function push(region:PanelTest,left:Solid[],right:Solid[]=[]){
    if(!left.length||(!right.length&&region!=='walls'))throw Error('Missing surfaces for '+region)
    frames.push({actor:u.actor,region,left:left.map(place),right:right.map(place)})
  }
  for(const kind of tests)switch(kind){
    case 'boots':{
      const parts=(side:string)=>u.clothes.filter(s=>s.side===side&&s.tag==='boot')
      push(kind,parts('left'),parts('right'))
      break
    }
    case 'collar':push(kind,[u.head],u.body.filter(s=>s.id==='collar'));break
    case 'hem':{
      const drape=u.clothes.filter(s=>s.id==='coat-skirt'||s.id==='apron')
      if(drape.length)push(kind,drape,u.clothes.filter(s=>s.tag==='leg'))
      break
    }
    case 'sash':{
      const tails=u.clothes.filter(s=>s.tag==='tail')
      if(tails.length)push(kind,tails,[...u.body,...u.clothes.filter(s=>s.tag==='coat'||s.tag==='belt')])
      break
    }
    case 'skirt':if(u.free)push(kind,[u.free],u.body.filter(s=>s.id==='upper coat'));break
    case 'walls':push(kind,u.all);break
  }
  return frames
}
export type PanelSnapshot=ReturnType<typeof motionPanels>
export function panelTransit<R extends string>(previous:Panels<R>[],current:Panels<R>[],walls:Barrier[]){
  if(previous.length!==current.length)throw Error('Moving panels changed between samples')
  return previous.map(({actor,region,left,right},i)=>{
    const next=current[i]!
    if(next.actor!==actor||next.region!==region||left.length!==next.left.length||right.length!==next.right.length)
      throw Error('Moving panels changed on '+actor+' '+region)
    let bound=Infinity,pairs=0,candidates=0,triangles=0,splits=0,closest=''
    const unresolved:string[]=[]
    function update(d:number,label:string){
      if(!Number.isFinite(d))throw Error('Invalid separation on '+label)
      if(d<bound){bound=d;closest=label}
      if(!(d>0))unresolved.push(label)
    }
    function match(x:Solid,y:Solid,u:Solid,v:Solid){
      pairs++
      const label=x.id+' / '+u.id
      if(x.id!==y.id||u.id!==v.id)throw Error('Moving pieces changed on '+label)
      const first=join(x,y),second=join(u,v)
      const coarse=gap(first,second)
      if(coarse>slack){update(coarse,label);return}
      const r=select(u,v,first,false)
      const l=r&&select(x,y,second,region==='collar')
      if(!l||!r){update(slack,label);return}
      candidates++
      const proof=certifyMotion(l[0],l[1],r[0],r[1])
      triangles+=proof.triangles
      splits+=proof.splits
      update(proof.ok?Math.min(slack,proof.bound):0,label)
    }
    for(const [j,x]of left.entries()){
      const y=next.left[j]!
      if(x.id!==y.id)throw Error('Moving pieces changed on '+x.id)
      if(region==='walls'){
        if(!walls.length)throw Error('Choose a fixed obstacle')
        for(const wall of walls){
          assertWall(wall)
          pairs++
          // A box that overlaps a wall cannot prove safe passage.
          // Keep it for inspection even if the smaller probes are clear.
          const b=join(transformed(x,wall.frame.local),transformed(y,wall.frame.local))
          update(separation(wall,b),x.id+' / '+wall.name)
        }
      }else for(const [k,u]of right.entries())match(x,y,u,next.right[k]!)
      if(region==='sash')for(let k=j+1;k<left.length;k++)match(x,y,left[k]!,next.left[k]!)
    }
    if(!pairs)throw Error('No moving pairs for '+region)
    return {actor,region,pairs,candidates,triangles,splits,bound,closest,unresolved}
  })
}
