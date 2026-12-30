/** Register a detailed construction head by its own cranial mount.
 * The closed head height and the mount remain fixed through expressions.
 * Camera rotation affects the projection only. */
import {type V,type P,add,sub,dot,mul} from '../space'
import {basisAngles} from './neck-turn'
import type {Stage} from './model'

export function portraitSeat(v:Stage,mount:V,height=v.cap){
  if(!Number.isFinite(height)||height<=0)throw Error('Choose a positive head height.')
  const {x,y,z}=v.head
  const vector=([a,b,c]:V)=>add(add(mul(x,a*height),y,b*height),z,c*height)
  const point=(p:V)=>add(v.get('head'),vector(sub(p,mount)))
  const origin=point([0,0,0]),center:P=v.pt(origin)
  const toCamera=(p:V):V=>[dot(v.x,p),dot(v.y,p),dot(v.eye,p)]
  const rotation=basisAngles({x:toCamera(x),y:toCamera(y),z:toCamera(z)})
  return {mount,origin,center,height,point,rotation}
}
