/** Trousers carried by a moving leg, with the cloth caught in a work
 * boot. Work in the limb frame. The cuff stays on the shin as the foot
 * turns. Leave the upper edge beneath the tunic or fitted seat. */
import {type V,add,sub,mul,dot,norm,clamp,lerp,length,tau} from './space'
import {z} from 'zod'
export const tuckStyle=z.object({
  at:z.number().min(.58).max(.96).optional(),
  fullness:z.number().min(0).max(1.45).default(.854),
  side:z.enum(['left','right']).optional(),
  /** Continue a matching fitted seat into the two loose legs. */
  join:z.boolean().optional(),
}).strict()
const smooth=(x:number)=>clamp(x)**2*(3-2*clamp(x))
const bell=(x:number,w:number)=>Math.exp(-((x/w)**2))
export function caughtAt(top:V,knee:V,ankle:V){
 const v=sub(ankle,knee)
 const t=.5+.5*dot(sub(top,knee),v)/dot(v,v)
 if(!Number.isFinite(t)||t<.58||t>.96)throw Error('Choose a lower boot or set tuck.at from .58 to .96.')
 return t
}
export function tuckedSurface(
  free:{at:(u:number,v:number)=>V;axis:(v:number)=>V;tube:boolean},stop:number,sign:number,f:number,join=false,
){
 if(!free.tube)throw Error('A tucked hem needs a tubular fold.')
 const into=stop+.032
 // Reduce the slack at each anchor. A short break sits on the turned
 // cuff. At the back, compression moves the break higher up the calf.
 const axis=(v:number)=>free.axis(v*into)
 function at(u:number,v:number){
   const t=into*v,a=tau*u,x=sign*Math.cos(a),z=Math.sin(a)
   const base=free.axis(t),r=sub(free.at(u,t),base)
   const fall=(stop-t)/Math.min(.19,stop-.506)
   const up=join?smooth(t/.121):smooth((t-.063)/.151)
   const slope=fall-.059*x+.047*z
   const pocket=bell(slope-.386,.275)
   const gather=.063*Math.sin(5*a+x+.89*fall)+.067*Math.cos(3*a-.78*fall)
   const fulness=(.094*bell(t-.516,.22)+(.134+gather)*pocket-.031*bell(slope-.71,.143))*f
   // Let the seat carry through the upper thigh before the taper.
   const back=join?.117*bell(t-.148,.073)*Math.max(0,-z)**2:0
   const fit=(lerp(join?.884:.64,1,up)+back)*lerp(.624,1,smooth((slope+.077)/.341))
   const outward=mul(r,(1+fulness)*fit)
   const along=norm(sub(free.axis(t+.001),free.axis(t-.001)))
   const breakAt=.096*f*pocket*length(r)*(.16+.6*z-.53*x-.354*Math.sin(4*a))
   return add(add(base,outward),along,breakAt)
 }
 return {at,axis,tube:true}
}
