/** Narrow phase. Rebuild the actual ink geometry before projection.
 * The glove, cuff, elbow cloth and carried key are separate movers.
 * The full assembly checks heads, boots, ties and free hems. A shared
 * wrist remains a single closed mesh. */
import type {V} from '../space'
import {type Surface,unit} from '../handoff/geometry'
import {panelCollider,collider,crossings,overlaps,extents} from '../handoff/collisions'
import {wardrobe} from '../life/wardrobe'
import {costume,type Stream} from '../winding/tailor'
import {workingHands} from '../winding/print'
import type {WorkingPose} from '../winding/reach'
import type {Legs} from '../winding/step'

export type Garments={feet:Legs,flutter:number,stream?:Stream}
export type Crossing={side:'left'|'right'|'key',part:string,object:string,at:V}
type Sections=ReturnType<typeof workingHands>['sections']

/** A designated pad may touch its boss. A proper crossing of any metal
 * triangle still fails, including a crossing made by a loaded finger.
 * Alternating the hands never turns an entire hand into an exception. */
function between(hits:Crossing[],side:Crossing['side'],from:Surface[],id:string,to:Surface[]){
  const candidates=to.map(s=>({s,box:extents(s),tree:undefined as ReturnType<typeof collider>|undefined}))
  for(const s of from){
    const box=extents(s),near=candidates.filter(q=>overlaps(q.box,box))
    if(!near.length)continue
    for(const w of crossings(s,near.map(q=>q.tree??=collider(q.s))))
      hits.push({side,part:s.name,at:w.at,object:id+'/'+w.object})
  }
}

export function checkPanels(actor:WorkingPose,dress:Garments,carryKey:boolean,
  sections:Sections=workingHands(actor,0,carryKey,true).sections,
  fitted?:{top:ReturnType<typeof wardrobe>,lower:ReturnType<typeof costume>}){
  const {v}=actor,{feet,flutter,stream}=dress
  const {pieces}=fitted?.top??wardrobe(v,unit,p=>p,1,'both',true)
  const objects=pieces.map((p,i)=>panelCollider(['torso','collar','pin'][i]??p.surfaces[0]!.name,v.job.actor,p,i===0?0:undefined))
  const lower=fitted?.lower??costume(v,feet,flutter,stream)
  for(const {part} of lower.surfaces){
    if(/^(left-trouser|right-trouser|flight-seat|flight-belt|loop|flight-buckle|seat|knot|station-clasp|coat-skirt|apron|pocket|mark)$/.test(part.name))
      objects.push(collider(part))
  }
  const hits:Crossing[]=[]
  for(const side of ['left','right','key'] as const){
    for(const s of sections[side]){
      for(const witness of crossings(s,objects))hits.push({side,part:s.name,...witness})
    }
  }
  between(hits,'left',sections.left,'right',sections.right)
  if(carryKey){
    if(!sections.key.length)throw Error('Missing carried key')
    for(const side of ['left','right'] as const)between(hits,side,sections[side],'key',sections.key)
  }
  return hits
}
export function betweenActors(a:Sections,at:(p:V)=>V,b:Sections,bt:(p:V)=>V){
  const place=(parts:Surface[],f:(p:V)=>V)=>parts.map(p=>({...p,rows:p.rows.map(row=>row.map(f))}))
  const hits:Crossing[]=[]
  const sides=['left','right','key'] as const
  const second=sides.map(s=>({side:s,parts:place(b[s],bt)}))
  for(const side of sides){
    const source=place(a[side],at)
    for(const q of second)if(q.parts.length&&source.length)between(hits,side,source,'partner/'+q.side,q.parts)
  }
  return hits
}
