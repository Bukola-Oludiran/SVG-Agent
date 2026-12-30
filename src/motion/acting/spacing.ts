import {clamp01,lerp,smooth} from './score'
export type Spacing={rest:'even'|'taper'|'snap',arrival:'brake'|'coast'|'fall'}
/** Blend factor for a chart that ends at rest. Full cubic easing is
 * expensive on very short beats. Keep a little travel at each end. */
export function easingFraction(r:Spacing){
 return r.rest==='taper'?.87:r.rest==='snap'?1:0
}
export function distanceFraction(t:number,r:Spacing,stop:'deliberate'|'collision'){
 const u=clamp01(t)
 if(stop==='collision'){
   if(r.arrival==='fall')return u*(.62+.38*u)
   return r.arrival==='coast'?u:smooth(u)
 }
 if(r.rest==='snap')return smooth(smooth(smooth(u)))
 return lerp(u,smooth(u),easingFraction(r))
}
