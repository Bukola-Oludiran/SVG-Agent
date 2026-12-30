/** Support a visitor on a lifted palm. The anchors are interpolated
 * directly on the same triangles the artist sees, in palm coordinates. */
import {type V,O,Y,add,mix,sub,mul,clamp,cross,dist} from '../space'
import {type Character,articulate,type HandSpec} from '../handoff/hand'
import {unit} from '../handoff/geometry'
import type {ArmSeat} from '../handoff/load'
import type {WindingSupport} from '../winding/grip'

export type PalmMark=[number,number]
export const perches:[PalmMark,PalmMark]=[[3.26,.241],[5.48,.245]]
export function palmPoint(rows:V[][],[along,around]:PalmMark){
  if(!(along>=0&&along<rows.length-1&&around>=0&&around<1))throw Error('Choose a point on the palm')
  const a=Math.floor(along),u=along-a,b=rows[a]!.length
  const k=Math.floor(around*b),w=around*b-k,j=(k+1)%b
  const first=rows[a]!,last=rows[a+1]!
  // Triangle split is 00,01,11 and 00,11,10.
  const p=first[k]!,q=last[j]!
  return w>u?add(add(p,sub(first[j]!,p),w-u),sub(q,p),u):
    add(add(p,sub(last[k]!,p),u-w),sub(q,p),w)
}
export function openArms(actor:Character,right:HandSpec,left:HandSpec,load=0,marks=perches):WindingSupport{
  if(right.side!=='right'||left.side!=='left'||!Number.isFinite(load)||load!==clamp(load))
    throw Error('Check the hand sides and carried weight')
  function handAt(spec:HandSpec):ArmSeat{
    const {wrist,basis:frame}=spec
    const hand=articulate(actor,spec)
    const joints=hand.digits.map(d=>({id:d.id,points:d.joints}))
    return {actor,hand,wrist,frame,joints,contacts:[],load:0,torque:O,force:O}
  }
  const r=handAt(right),l=handAt(left)
  const pads=marks.map(q=>palmPoint(r.hand.palm.rows,q))
  if(dist(pads[0]!,pads[1]!)<.04)throw Error('Spread the two contact marks')
  const center=mix(pads[0]!,pads[1]!)
  r.force=mul(Y,load)
  r.load=load
  r.torque=cross(sub(center,right.wrist),r.force)
  return {at:p=>p,local:p=>p,basis:unit,center,mass:center,right:r,left:l,bearing:1-load,share:load?1:0,resistance:0}
}
export function seats(s:WindingSupport,marks=perches){
  return marks.map(mark=>s.at(palmPoint(s.right.hand.palm.rows,mark))) as [V,V]
}
