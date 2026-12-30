/** The jump lens has a hard cut at each end. Turn the two other
 * time windows into exposed rows using the very same clock as the run. */
import {type Take,takeSpec,cuts,frames,worldTime} from './timeline.mts'
type Change='bank'|'camera'|'energy'
function open(a:number,b:number):[number,number]{
  let i=1,j=frames
  while(worldTime(i)<=a)i++
  while(worldTime(j)>=b)j--
  return [i,j]
}
const leap=cuts.findIndex(c=>c.id==='leap')
export const range={bank:open(341,424),camera:[cuts[leap]!.start,cuts[leap+1]!.start-1],energy:open(341,428)} as const
export function differences(from:Take,to:Take){
  const a=takeSpec.parse(from),b=takeSpec.parse(to)
  const changes:Change[]=[]
  if(a.bank!==b.bank)changes.push('bank')
  if(a.orbit!==b.orbit||a.height!==b.height)changes.push('camera')
  if(a.energy!==b.energy)changes.push('energy')
  return changes
}
export function revision(from:Take,to:Take){
  const list=differences(from,to)
  const level=(t:number)=>list.some(k=>t>=range[k][0]&&t<=range[k][1])?'all':'none'
  const ends=new Set<number>([...cuts.map(c=>c.start),...Object.values(range).flatMap(([a,b])=>[a,b+1]),frames+1])
  // Keep cut points independent of the requested version. Unchanged
  // compressed segments can then be copied without another video encode.
  const rows=Array.from(ends).sort((a,b)=>a-b)
  const spans=rows.slice(0,-1).map((first,i)=>({first,last:rows[i+1]!-1,level:level(first)}))
  return {list,level,spans,rows:spans.reduce((n,s)=>n+(s.level==='none'?0:s.last-s.first+1),0)}
}
