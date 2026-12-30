/** Coordinates in head lengths. Each opposed pair carries two rails.
 * Carry the hinge forward from the previous rib. Never change its length. */
import {type P,type V,rad} from '../../../src/construction/space.ts'
import {at,ease,pulse} from '../station/company.mts'
import {axes,type Point} from '../station/projection.mts'
import {tracking} from '../../../src/construction/travel/course.ts'

export const pitch=18,deckLine=-2.064
export const bolts=[1394,1408,1426,1439,1455,1469] as const
export const stations=[-pitch*3,pitch*3]
export type Rib={i:number,start:P,end:P,angle:number,base:Point,fastened:boolean}

export function spans(t:number){
  const parts:Rib[]=[]
  for(const [i,stop] of bolts.entries()){
    const right=i%2,dir=right?-1:1
    const start:P=parts[i-2]?.end??[stations[right]!,deckLine]
    const angle=-(1-ease(t,stop-48,stop))*[86,109,72][Math.floor(i/2)]!
    const end:P=[start[0]+dir*Math.cos(angle*rad)*pitch,start[1]+Math.sin(angle*rad)*pitch]
    const along=axes([...start,0],0,0,angle)
    const base:Point=(x,y,z=0)=>{
      const [u,v]=along(x,y,z)
      return [start[0]+dir*(u-start[0]),v,z]
    }
    parts.push({i,start,end,angle:angle||0,base,fastened:t>=stop})
  }
  return parts
}

export function train(t:number){
  return at(t)([1,279.5],[49,183.2],[92,120],[155,74.6],[183,66.15],[203,64.592],[220,64.691],
    [1497,64.691],[1550,61.036],[1588,43.67],[1613,17.1],[1649,-40.321],[1704,-162.809],[1760,-297])
}

export function motor(t:number){
  const x=train(t)
  const r=.11*Math.sin(.257*t)*((1-ease(t,138,194))+ease(t,1531,1603))
  const jolt=ease(t,181,199)-ease(t,199,220)
  const car=axes([x,r,0],0,.3*r,jolt*.871)
  return {x,car,phase:-x*39.377}
}

export function panorama(t:number){
  if(t<200)return gap(t)
  if(t<1500)return fans(t)
  return express(t)
}

function gap(t:number){
  const c=at(t)
  const x=c([35,199],[64,169],[95,87],[146,16],[189,2])
  const y=c([42,4],[72,1.14],[150,-8.827],[197,-4.2])
  const view:V=[x,y,-2.7]
  return tracking(view,c([30,-43],[77,-26],[137,-4],[190,-13]),
    c([42,13],[121,2],[207,4]),c([41,142],[146,292]),
    c([38,65],[71,106],[140,222],[197,184]),c([34,-6],[73,-3],[146,1.8],[205,-1.28]))
}

function fans(t:number){
  const u=ease(t,1340,1486),v=pulse(t,1469,12,25)
  const aim:V=[-22+26*u,-13+11*u,-1.7]
  return tracking(aim,-18+38*u,7+6.8*u,286,134+82*u+2*v,4-9*u+v*.439)
}

function express(t:number){
  const c=at(t)
  const aim:V=[c([1558,32],[1604,15],[1664,-19],[1723,-84]),c([1563,1],[1602,-3],[1652,1],[1718,7]),-2.7]
  return tracking(aim,c([1552,-32],[1621,-9],[1729,32]),c([1552,6],[1616,15],[1716,1.3]),
    c([1549,139],[1672,372]),c([1557,66],[1592,115],[1640,214],[1714,258]),
    c([1550,-4],[1611,-7],[1678,-3],[1726,5]))
}
