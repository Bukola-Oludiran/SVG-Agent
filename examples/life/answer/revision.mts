/** Smallest time spans and source levels that a revision can affect.
 * Retiming Oru is protected at both ends. Her glance to Ama and the
 * flight attachment occur well outside that range. */
import {type Take,takeSpec,cuts,frames} from './timeline.mts'
type Change='timing'|'camera'|'weight'
export const range={timing:[150,215],camera:[312,389],weight:[355,387]} as const
export function differences(from:Take,to:Take){
  const a=takeSpec.parse(from),b=takeSpec.parse(to)
  const changes:Change[]=[]
  if(a.hold!==b.hold)changes.push('timing')
  if(a.orbit!==b.orbit||a.height!==b.height)changes.push('camera')
  if(a.energy!==b.energy)changes.push('weight')
  return changes
}
export function revision(from:Take,to:Take){
  const list=differences(from,to)
  const active=(t:number)=>list.filter(k=>t>=range[k][0]&&t<=range[k][1])
  const level=(t:number)=>{
    const affected=active(t)
    if(affected.includes('camera')||affected.includes('weight'))return 'all'
    if(affected.includes('timing'))return 'Oru'
    return 'none'
  }
  const ends=new Set<number>([...cuts.map(c=>c.start),...Object.values(range).flatMap(([a,b])=>[a,b+1]),frames+1])
  // Keep cut points independent of the requested version. Unchanged
  // compressed segments can then be copied without another video encode.
  const rows=Array.from(ends).sort((a,b)=>a-b)
  const spans=rows.slice(0,-1).map((first,i)=>({first,last:rows[i+1]!-1,level:level(first)}))
  return {list,level,spans,rows:spans.reduce((n,s)=>n+(s.level==='none'?0:s.last-s.first+1),0)}
}
