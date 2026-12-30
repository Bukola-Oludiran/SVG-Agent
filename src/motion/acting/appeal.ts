export type Design={focus:'equal'|'feature'|'oversize',line:'busy'|'reduce'|'plain'}
/** Budget small interior marks at the smallest intended viewing size.
 * Signature shapes stay legible even if all the trim is removed. */
export function characterDesign(height:number,rule:Design){
 if(!Number.isFinite(height)||height<=0)throw Error('Give the character a positive screen height')
 const emphasis=rule.focus==='equal'?1:rule.focus==='feature'?1.148:1.84
 const detail=rule.line==='busy'?1:rule.line==='reduce'?Math.max(.56,Math.min(.83,.56+height/965)):0
 const keep=(width:number,meaning:'feature'|'identity'|'decoration')=>{
   if(!Number.isFinite(width)||width<0)throw Error('Invalid projected mark width')
   if(meaning==='feature')return true
   if(!detail)return false
   if(meaning==='identity')return true
   return detail===1||width>=1/detail
 }
 return {emphasis,detail,keep}
}
