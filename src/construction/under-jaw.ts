/** Redraw only the soft tissue on the *underside* of the moving jaw.
 * A continuous bank of the head mesh carries it from the chin towards
 * the throat. The outer jaw angle, nose plumb and dental hinge stay put. */
import {type V,clamp,tau} from './space'
const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
export function underJaw(point:V,u:number,level:number,pad:number):V{
 if(!pad||level<-.5||level>=-.351)return point
 const back=-Math.cos(tau*u)
 if(back<=0)return point
 const along=ease((-.351-level)/.098)*ease((level+.499)/.05)
 const side=ease(back/.881)*ease((.198-Math.abs(point[0]))/.187)
 const sag=pad*along*side
 return [point[0],point[1]-.093*sag,point[2]-.009*sag]
}
