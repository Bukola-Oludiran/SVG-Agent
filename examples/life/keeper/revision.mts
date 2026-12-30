/** Each camera edit is bounded by a cut. A replacement take cannot
 * alter a row outside the affected shots. The first view is locked. */
import {type Take,type Shot,settingsFor,shots,involves,shotAt} from './timeline.mts'
import {giants} from './camera.mts'
import {onAir} from './flight.mts'
type Control=Exclude<keyof Take,'format'|'only'>
const controls:Control[]=['lift','orbit','yaw','tide','shoal','wing']
export function differences(from:Take,to:Take){
  const pairs=shots.map(([id])=>({id,a:settingsFor(from,id),b:settingsFor(to,id)}))
  return controls.filter(c=>pairs.some(({id,a,b})=>uses(id,c)&&a[c]!==b[c]))
}
export function uses(id:Shot,key:Control){
  if(id==='door')return false
  if(key==='orbit'||key==='lift')return involves(id)
  if(key==='yaw'||key==='tide')return giants(id)
  if(key==='shoal')return id==='fountain'||id==='morning'
  return onAir(id)
}
export function revision(from:Take,to:Take){
  const list=differences(from,to)
  const level=(t:number)=>{
    const id=shotAt(t)[0],a=settingsFor(from,id),b=settingsFor(to,id)
    return list.some(c=>uses(id,c)&&a[c]!==b[c])?'all':'none'
  }
  const spans=shots.map(([id,first,last])=>({id,first,last,level:level(first)}))
  return {list,level,spans,rows:spans.reduce((n,s)=>n+(s.level==='none'?0:1+s.last-s.first),0)}
}
