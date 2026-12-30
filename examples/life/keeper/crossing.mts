import {type Strike,stride,bound,sprint} from '../../../src/construction/travel/stride.ts'
import {arrival} from '../../../src/construction/keeper/arrival.ts'
import {road,rise,count,oruRun,amaRun} from '../passage/route.mts'
import {pulse,soft} from './paper.mts'
export const level=rise*count,anchor=138.42
export const stage=road(anchor,0,level)
export const world=(x:number,y:number,z:number)=>stage.world([x,y,z])
export const start=716
// Take over exactly at the cut, retaining the outgoing time and phase.
export function runway(a:boolean){
  const prints:Strike[]=(a?amaRun:oruRun).steps.slice(0,68).map(({t,s,h,lane,side,leap})=>({t:t-start,s,h,lane,side,leap}))
  function put(t:number,s:number,lane:number,spread?:number,yaw?:number){
    const side=prints.at(-1)!.side==='left'?'right':'left'
    prints.push({side,t,s,h:level,lane,spread,yaw})
  }
  // Shorten the recovery before widening the final stance. Stagger the
  // prints in both axes and keep the camera out of the step solver.
  if(a){
    put(35.1,115.83,2.18);put(45.88,119.16,2.02);put(56,122.91,1.84)
    put(66.5,126.88,1.76);put(77,130.74,1.71);put(87,134.21,1.64)
    put(98.5,136.991,1.624,.394);put(110,138.247,1.58,.571,12);put(124,139.037,1.58,.637,-24)
  }else{
    put(30.68,116.14,-2.282);put(41.48,119.851,-2.123);put(52.12,123.42,-1.968)
    put(62.48,127.47,-1.858);put(72.54,131.22,-1.777);put(82.5,134.833,-1.679)
    put(92.84,137.225,-1.597,.322);put(103,138.407,-1.514,.497,-13);put(115.5,139.433,-1.514,.462,24)
  }
  for(let i=0;i<3;i++){
    const q=prints.at(-1)!
    put(q.t+12,q.s+.7,q.lane)
  }
  const run=stride(road,prints,a?bound:sprint)
  return {...arrival(road,run,a?110:103),run}
}
export const oru=runway(false),ama=runway(true)
export function walk(t:number,a:boolean){
  const trip=a?ama:oru
  const breath=Math.sin(t*.109-(a?2:.43)),gasp=pulse(t,a?142:132,11,26)
  const shift=soft(t,a?408:401,a?425:420,a?656:595,a?694:642)
  const h=a?3.697:3.828
  return trip.sample(t,{
    lateral:(a?-1:1)*(.043+.085*shift+.044*Math.sin(t*.056)+.069*soft(t,938,963,977,1008)),
    height:h+.018*breath+.028*gasp-.038*pulse(t,410,14,18)-.053*pulse(t,944,8,19)
      +.031*pulse(t,a?492:538,12,21)-.049*pulse(t,a?637:561,9,16),
    advance:.028*Math.cos(t*.103)+.069*shift+.057*pulse(t,417,12,16)-.069*soft(t,802,859,906,931)
  })
}
