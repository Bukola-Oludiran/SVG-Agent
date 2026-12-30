import {clamp01} from './score'
export type Push={range:'literal'|'clear'|'extreme',select:'whole'|'accent'|'duration'}
/** Increase a displacement around its local neutral. Accent is the
 * available envelope, separate from overall amplitude or drawing size. */
export function push(value:number,accent:number,seconds:number,rule:Push){
 if(![value,accent,seconds].every(Number.isFinite)||seconds<=0)throw Error('Use a finite pose and duration')
 const amount={literal:0,clear:.43,extreme:1.32}[rule.range]
 const emphasis=rule.select==='whole'?1:clamp01(accent)
 const brevity=rule.select==='duration'?.48+.81*clamp01(.188/seconds):1
 return value*(1+amount*emphasis*brevity)
}
