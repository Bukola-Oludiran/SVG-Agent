/** Check native construction coordinates. This includes the hidden
 * surfaces on both sides of the wrist and inside a coat silhouette. */
import {workingHands} from '../../../src/construction/winding/print.ts'
import {costume} from '../../../src/construction/winding/tailor.ts'
import {type SetParts,footing} from '../../../src/construction/contact/scenery.ts'
import {checkDress,assembly} from '../../../src/construction/contact/solids.ts'
import {checkPanels} from '../../../src/construction/contact/panels.ts'
import type {Player} from './company.mts'
export const paper:SetParts={floor:()=>({name:'stage',top:0,depth:1.3,edge:10}),ceiling:0,walls:[]}
export function single(p:Player,set=paper,withKey=false,shaft:Player['who']='sena'){
  const {actor,dress,portrait,place,prints}=p
  const hands=workingHands(actor,0,withKey,true,shaft).sections
  const lower=costume(actor.v,dress.feet,dress.flutter,dress.stream)
  const q=assembly(actor.v,portrait,lower,hands)
  const coat=checkDress(q),panels=checkPanels(actor,dress,withKey,hands,{top:q.top,lower})
  const ground=footing(p.who,q.all,place,dress.feet,prints,set)
  const hits=[...coat.hits,...ground.hits,...panels]
  const notes=[...ground.faults]
  const arms=[actor.left.report,actor.right.report]
  for(const r of arms)if(!(r.error<1e-7&&r.wristAngle<42))notes.push(r.side+' arm')
  return {ok:hits.length+notes.length===0,hits,notes,arms,q,ground,hands}
}
