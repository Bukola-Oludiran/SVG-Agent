/** The glass divides into twelve overlapping leaves. The clear opening is
 * the inscribed circle. Keep the folded bird behind it until the last stop. */
import {at,ease,blink,pulse} from '../station/company.mts'
import {smallPerch} from './perch.mts'
import {marks} from './answer.mts'
import {hatchling,type Chick} from './copper.mts'

export function iris(t:number){
  const advance=ease(t,marks.open,1031)
  const radius=387*(.87*advance+.13*ease(t,991,1038))
  const catchUp=6.4*pulse(t,947,7,9)-2.13*pulse(t,961,6,8)
  const turn=-36*advance+catchUp+2.77*pulse(t,1039,12,17)
  return {radius,turn}
}

function enter(t:number):Chick{
  const c=at(t)
  const x=c([927,169],[961,103],[984,12],[1009,-4],[1029,13],[1046,-12],[1065,6])
  const y=c([927,84],[957,23],[981,-18],[1002,29],[1032,-16],[1049,11],[1066,37])
  const size=c([927,287],[977,116],[1004,132],[1034,160],[1065,177])
  const roll=c([925,1],[958,28],[1004,-6],[1032,11],[1063,-6])
  const nod=c([923,-7],[956,19],[983,12],[1001,-21],[1038,4],[1067,13])
  const phase=t*.245,fan=.146+.283*pulse(t,1009,17,18)
  const tilt=c([927,0],[956,-21],[994,5],[1037,-8],[1066,-24])
  return {t,x,y,size,roll,yaw:-14,bank:-7,phase,fan,tilt,nod,fold:1,gape:pulse(t,1047,4,9),
    shut:blink(t,951,977,1022,1044),look:Math.sin(t*.086)}
}

export function release(t:number){
  const pose=enter(t)
  const through=t>=1041
  const bound=Math.hypot(pose.x,pose.y)+1.73*pose.size
  return {through,bound,pose,bird:hatchling({...pose,seat:smallPerch(t)})}
}
