/** Weight-line diagnostics for a pose on a rolling floor. Body, object
 * and footprints are in deck coordinates. Project along gravity in
 * world coordinates, with the deck's attitude at that time. Report a
 * plan-view margin, not dynamic stability, muscle force or friction. */
import {type V,type P,add,mix,Y,mul} from '../space'
import {convexHull} from '../pose'
import {plane,supportMargin} from '../force/support'
import {sole,type Legs} from '../winding/step'
import {massCue} from '../winding/balance'
import type {WorkingPose} from '../winding/reach'
import {reverse} from '../handoff/geometry'
import type {Floor} from './swing'

export function supportPolygon(boots:Legs,place:(q:V)=>V){
  const points:P[]=[]
  for(const side of ['left','right'] as const){
    const f=boots[side]
    for(const end of ['heel','toe'] as const){
      if(f.ground!==end&&f.ground!=='flat')continue
      for(const sign of [-1,1]){
        const p=place(f.at(sign*sole.width,0,sole[end]))
        if(!p.every(Number.isFinite)||Math.abs(p[1])>1e-5)throw Error('Unregistered '+side+' '+end)
        points.push(plane(p))
      }
    }
  }
  return convexHull(points)
}
export function weightLine(deck:Floor,body:V,prop:V,ratio:number,hull:P[]){
  if(!Number.isFinite(ratio)||ratio<0||![...body,...prop,...hull.flat()].every(Number.isFinite))
    throw Error('Supply a finite weight ratio and positions')
  const down=reverse(deck.basis,mul(Y,-1))
  if(down[1]>-1e-6)throw Error('The support surface must face up')
  const centre=mix(body,prop,ratio/(1+ratio))
  const at=plane(add(centre,down,-centre[1]/down[1]))
  return {centre,at,margin:supportMargin(hull,at)}
}
export function balanceOnDeck(deck:Floor,actor:WorkingPose,legs:Legs,place:(q:V)=>V,prop:V,ratio:number){
  // Exclude the clock key from the inherited body cue. Add the carried
  // load only once and only when the actor has taken its weight.
  const body=place(massCue({...actor,grip:{...actor.grip,bearing:1}}))
  const hull=supportPolygon(legs,place)
  return {body,hull,...weightLine(deck,body,prop,ratio,hull)}
}
