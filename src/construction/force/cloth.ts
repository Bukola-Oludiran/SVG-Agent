import {clamp} from '../space'
export type Cloth='soft'|'canvas'|'leather'
/** A wrinkle is a response to shortened cloth. The tension stroke on
 * the opposite side is not another stack of matching wrinkles. */
export function drapeAtBend(bend:number,material:Cloth,span:number,radius:number){
  if(![bend,span,radius].every(Number.isFinite)||radius<=0||span<0)throw Error('Use a finite bend, length and positive garment radius.')
  const flex=clamp((bend-11)/114)
  const preset={soft:[.227,3.54,.704],canvas:[.329,2.91,.833],leather:[.486,1.9,.962]} as const
  const [turn,count,reach]=preset[material]
  const pitch=radius*turn
  const n=Math.min(Math.floor(Math.max(0,span*.42)/(pitch*1.07)),Math.floor(count*Math.sqrt(flex)+.37))
  const folds=Array.from({length:n},(_,i)=>({
    before:pitch*(.74+i*.98),reach:radius*(reach+flex*.57)*(1-.157*i),
    depth:pitch*(.65+flex*.41)/(1+.15*i),
  }))
  return {folds,flex,pitch,extension:radius*reach}
}
