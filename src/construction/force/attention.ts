import {clamp} from '../space'

export const rise=(t:number,a:number,b:number)=>{
  const u=clamp((t-a)/(b-a))
  return u*u*(3-2*u)
}
/** Use the same phase for both sides of a reversal. Distribute the turn
 * through the body. The head leads the chest and the pelvis responds last. */
export const attention=(t:number)=>({
  ear:rise(t,0,.489),ribs:rise(t,.104,.811),hips:rise(t,.252,1),
  arm:rise(t,.178,.953),wrist:rise(t,.242,.941),fingers:rise(t,.319,1),
  trail:rise(t,.286,.972),
})
