import {type Intention,intention} from '../../../src/construction/performance/intent.ts'
import type {Direction} from './score.mts'
import {type V,at,mix,ease} from '../station/company.mts'

const doubt:Intention={
  expression:[[421,'smile',.52,.17],[435,'protest',.66,.141],[449,'question',1,.022],
    [464,'worry',.684,.097],[488,'question',1,.006],[507,'worry',1,.018],
    [531,'worry',.96,0],[551,'protest',.716,0],[570,'worry',.956,.012]],
  breath:[[421,0],[452,.87],[478,1.05],[502,1.19],[514,-.42],[531,-.74],[570,-.29]],
  fingers:[[421,.245],[444,.38],[463,.323],[481,.615],[499,.678],[507,1],[558,1],[570,.923]],
  attention:[[421,0],[428,0],[434,1],[453,1],[459,0],[570,0]],
  lids:[[421,0],[437,0],[440,1],[445,.091],[455,.244],[467,.023],[486,.252],
    [499,.167],[505,1],[526,1],[534,.351],[541,.249],[570,.193]]
}

const concern:Intention={
  expression:[[421,'smile',.52,.17],[431,'smile',.574,.157],[444,'alarm',.86,.524],
    [454,'alarm',.753,.36],[476,'worry',1,.235],[500,'worry',.98,.065],
    [532,'worry',.78,.18],[551,'smile',.34,.077],[570,'smile',.491,.033]],
  breath:[[421,0],[433,.131],[448,1.422],[458,1.313],[492,-.53],[507,-.45],[549,.48],[570,.148]],
  fingers:[[421,.245],[438,.384],[456,.219],[473,.002],[540,.014],[570,.098]],
  attention:[[421,0],[426,0],[432,1],[570,1]],
  lids:[[421,0],[482,0],[490,.053],[498,.031],[507,1],[510,1],[516,.05],[541,.02],[570,.081]]
}

function unsure(t:number):V{
  const k=at(t)
  const yaw=k([421,13],[431,12],[447,-39],[454,-41],[469,8],[484,27],[498,24],
    [507,-3],[518,19],[529,-4],[546,10],[570,8])
  const pitch=k([421,9],[449,4],[471,-11],[493,-14],[512,12],[530,15.4],[556,18],[570,16])
  const roll=k([421,-2],[451,-9],[480,7],[508,3],[533,-4],[570,-9])
  return [yaw-10,pitch,roll]
}

function soften(t:number):V{
  const k=at(t)
  const yaw=k([421,13],[429,11],[447,-49],[457,-62],[483,-58],[515,-66],[570,-61])
  const pitch=k([421,9],[441,-4],[452,-5],[482,7],[500,4],[513,10],[528,-1],[550,6],[570,2])
  const roll=k([421,-2],[448,-4],[471,5],[499,14],[527,11],[550,6],[570,4])
  return [yaw-10,pitch,roll]
}

export const follow=(t:number,d:Direction):V=>d==='doubt'?unsure(t):soften(t)

export function thought(t:number,direction:Direction,partner:V){
  const hand:V=[1.74,4.788,2.05]
  const route=mix(hand,[10,15,14],ease(t,452,460))
  const task=direction==='concern'?hand:mix(route,[-.1,4.3,2.7],ease(t,494,505))
  return intention(t,direction==='doubt'?doubt:concern,{task,partner})
}
