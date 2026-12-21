/** Rebuild only the unedited control fields that depend on the actor's
 * current measurements or pose. Keep custom colours, additions, deleted
 * parts and hand-edited rails. Rigid pin mounts already move with the rig. */
import type {ConstructionItem,ConstructionPlan} from './index'
import {figureItem} from './pose'
import {dress} from './uniform'

export function refitUniform(before:ConstructionPlan,after:ConstructionPlan,actor:string) {
  const updates:string[]=[]
  const preserved:string[]=[]
  const unchanged={plan:after,updates,preserved}
  if(!['ama','miro','sena'].includes(actor))return unchanged
  const find=(p:ConstructionPlan)=>p.items.find(q=>q.id===actor&&q.type==='figure')
  if(!find(before))return unchanged
  const known=before.items.some(q=>q.type==='drape'&&q.bind?.figure===actor&&
    (q.id==='left-sleeve'||q.id==='right-sleeve'))
  if(!known)return unchanged
  const cut=(p:ConstructionPlan)=>new Map(dress(figureItem.parse(find(p))).map(q=>[q.id,q]))
  const old=cut(before),next=cut(after)
  const same=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b)
  const items=after.items.map(q=>{
    const initial=old.get(q.id),fitted=next.get(q.id)
    if(!initial||!fitted||initial.type!==q.type||fitted.type!==q.type)return q
    const source=initial as Record<string,unknown>,target=fitted as Record<string,unknown>
    const value={...q} as Record<string,unknown>
    let changed=false,manual=false
    if(!same(source.mount,value.mount)||!same(source.bind,value.bind))return q
    for(const field of Object.keys(target)){
      if(same(source[field],target[field]))continue
      if(!same(source[field],value[field])){manual=true;continue}
      value[field]=target[field]
      changed=true
    }
    if(manual)preserved.push(q.id)
    if(!changed)return q
    updates.push(q.id)
    return value as ConstructionItem
  })
  return {plan:{...after,items},updates,preserved}
}
