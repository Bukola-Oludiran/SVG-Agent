/** The clock key stays rigid. Its leading lip lands on the fixed plane. */
import {type V,add,sub,dot} from '../../../src/construction/space.ts'
import {spin} from '../../../src/construction/handoff/geometry.ts'
import {keyTip} from '../../../src/construction/handoff/key.ts'
import {at} from '../station/company.mts'
import {sequence} from './score.mts'

export const marks=sequence({}).cues
const basis=spin([-39,-16,10])
const aim:V=[.31,5.85,1.849]
export const port={center:add(aim,basis.x,keyTip),basis}
export const clearance=(v:V)=>dot(sub(port.center,v),port.basis.x)

function swing(a:number){
  const k=at(a)
  const x=k([207,-.027],[276,.057],[603,.045],[695,.138],[731,.129],[752,.039],[776,.218],[786,.074],
    [marks.tap,aim[0]],[795,.122],[809,.042],[marks.second,aim[0]],[821,.089],[837,.194],[863,.051],[884,.084])
  const y=k([204,5.233],[276,5.119],[601,5.251],[690,5.682],[731,5.611],[751,5.472],[773,5.895],[783,5.991],
    [marks.tap,aim[1]],[796,5.942],[808,6.026],[marks.second,aim[1]],[822,5.97],[840,5.861],[884,5.577])
  const z=k([210,1.484],[279,1.613],[610,1.533],[695,1.43],[731,1.448],[751,1.334],[775,1.715],[784,1.522],
    [marks.tap,aim[2]],[795,1.644],[808,1.487],[marks.second,aim[2]],[821,1.608],[841,1.683],[884,1.454])
  return [x,y,z] as V
}

export function stroke(a:number){
  const center=swing(a)
  const tip=add(center,basis.x,keyTip)
  return {key:{center,basis},tip,gap:clearance(tip)}
}
