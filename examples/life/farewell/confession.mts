/** She starts, breathes, and tries again. Keep the gaze on Oru until the admission. */
import {type Line,speechAt} from '../../../src/construction/performance/speech.ts'
import {type V,type FaceKey,at,mix,ease,blink} from '../station/company.mts'

function confession(first:number):FaceKey[]{
  return [[570,'worry',.69,.044],[610,'question',.48,.094],[644,'hush',.46,.138],
    [first-4,'worry',.816,.139],[first+11,'worry',.97,.056],[first+19,'worry',1,.026],
    [first+32,'worry',.733,.19],[first+42,'question',.47,.127],[first+58,'worry',.76,.06],
    [first+72,'worry',.964,.052],[first+93,'worry',.896,.027],[795,'worry',.836,.027]]
}
function look(t:number,local:number,other:V){
  const seam=mix([-.096,3.66,2.66],other,ease(t,544,595))
  const hand=mix(seam,[-.643,4.688,3.773],ease(local,4,10)-ease(local,73,81))
  const pin:V=[other[0],other[1]-.821,other[2]]
  return mix(hand,pin,ease(local,28,34)-ease(local,44,50))
}

export function reply(t:number,other:V,line:Line){
  const local=t-line.first
  const lids=at(local)([-1,0],[9,.18],[15,1],[22,1],[29,.242],[38,.056],
    [55,.207],[63,.35],[68,.449],[78,.054],[87,.163],[111,0])
  const shut=Math.max(lids,blink(t,601,638,line.first+87))
  return {time:t,keys:confession(line.first),focus:look(t,local,other),
    speech:speechAt(line,t),blink:shut}
}
