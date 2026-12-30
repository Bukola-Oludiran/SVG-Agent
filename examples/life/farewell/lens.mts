/** Stay on the same side of the rail. Change scale on the change of thought. */
import {tracking} from '../../../src/construction/travel/course.ts'
import {ease} from '../station/company.mts'
import {railView,watchView} from './wave.mts'
import {part} from './score.mts'

function exchange(t:number){
  const k=ease(t,541,672)
  if(part(t)==='offer')return tracking([.135+.057*k-.194*ease(t,574,626),6.536,.32],-27+4*k,1.8-k,18,3.168-.391*k)
  const v=ease(t,650,802)
  return tracking([-1.68-.087*v,6.446+.045*v,-.32],12-6*v,2.49-2.7*v,19,3.42-.615*v)
}

function up(t:number){
  const u=ease(t,919,1053),k=ease(t,959,1032)
  if(part(t)==='lift')return tracking([-.093+u*.557,4.381+k*.943,.41],
    -18+6*u,5.913-18.292*u,31,16.176-u*6.665,-3.343+u*5.92)
  const a=ease(t,1032,1159)
  return tracking([1.989+.187*a,6.068+.117*a,1.073],1-13*a,-11-3*a,22,6.19+.34*a,3.42-5*a)
}

function expectant(t:number){
  if(part(t)==='wait'){
    const k=ease(t,1257,1378)
    return tracking([-.086-.868*k,5.871+.197*k,.21],-14+11*k,-6+8*k,26,8.331-2.314*k,2-3*k)
  }
  if(part(t)==='reflection'){
    const u=ease(t,1365,1467)
    return tracking([-1.916-.152*u,6.608+.116*u,-.275],-8+12*u,-1.73-2*u,21.1,2.931-.839*u,-3.22+4.16*u)
  }
  const a=ease(t,1562,1706)
  return tracking([-.687-.252*a,6.485+.173*a,.032],-19+11*a,-4-3.496*a,24,5.926-.744*a,-1.8+4.19*a)
}

export function lens(t:number){
  switch(part(t)){
    case 'rail':return railView(t)
    case 'wave':return watchView(t)
    case 'pause':return tracking([-.498,6.496,.11],-13,1.43,21,4.333)
    case 'offer':case 'reply':return exchange(t)
    case 'glint':return tracking([1.154,4.588,.833],-11,17,17,4.728,-6)
    case 'idea':return tracking([-.361,6.394,.018],-11,-3.23,22,5.351,-1)
    case 'lift':case 'signal':return up(t)
    default:return expectant(t)
  }
}
