/** A clockwork kingfisher in world coordinates. A rising current
 * throws him past the platform. Bank against it, fold the wings at
 * different speeds and land both feet on the palm triangles. */
import {type V,add,mul,mix,norm,Y,Z,X,turn,cross,tau,dist,clamp} from '../../../src/construction/space.ts'
import {type Bird} from '../answer/flight.mts'
import {type Camera,type Plate} from '../../../src/construction/travel/course.ts'
import {visitor} from '../answer/pip.mts'
import {group} from '../wind/ink.mts'
import {seats} from '../../../src/construction/response/support.ts'
import {type Body,type WorkingPose,at,ease,pulse,blink} from './company.mts'
import {landed} from './exchange.mts'
import type {Pass} from './print.mts'

export const down=landed
export function roost(b:Body,s:WorkingPose){
  const [a,d]=seats(s.grip)
  return [b.place.world(a),b.place.world(d)] as [V,V]
}
export function climb(t:number):V{
  const c=at(t)
  return [c([1,18],[427,12],[462,8],[479,4.5],[496,1.1],[516,-3.64],[534,-6.062],[557,-9.412],
    [580,-11.475],[596,-10.31],[605,-9.853],[616,-8.563],[621,-8.13]),
    c([1,18],[411,13],[456,9.74],[473,11.461],[481,10.913],[499,6.447],[509,6.814],[525,4.392],[543,7.931],[563,9.72],
      [579,8.894],[587,7.38],[596,6.945],[606,6.295],[615,5.233],[621,4.76]),
    c([1,27],[449,18.745],[471,16.533],[508,12.94],[526,11.173],[560,6.468],[581,5.12],[599,2.68],[610,1.578],[622,-.155])]
}
export function bird(t:number,pads:[V,V],late=0):Bird{
  const u=t-late,k=at(u)
  const fly=1-ease(u,down-1,down+18),land=ease(u,597,down-3)
  const phase=tau*((u-464)/9.33+1.2*ease(u,477,501)+1.134*ease(u,521,551)-1.312*ease(u,587,628))
  const flap=(n:number)=>Math.sin(phase-n*.745)
  const cushion=-.079*pulse(u,625,4,11)+.031*pulse(u,638,8,9)-.032*pulse(u,675,8,10)
  const tuck=1-ease(u,597,616)
  const dt=clamp(down-u,0,32)
  const landing=(p:V)=>add(add(add(p,Y,dt*.065-.00082*dt*dt),X,-.041*dt),Z,.029*dt)
  const journey=add(climb(u),Y,.099*flap(1.18)*tuck)
  const footCenter=mix(journey,landing(mix(...pads)),land)
  const here=add(footCenter,Y,.388+cushion+.009*Math.sin(t*.19))
  // Bank on the far turn. The sign is the facing of the bird. The
  // observer always sees the breast on the near side of the two wings.
  const yaw=k([405,10],[473,4],[501,-13],[522,-8],[546,-36],[564,-25],[576,-8],[587,11],[600,23],[620,24],[636,29],[675,39],[705,48],[743,27],[770,21],[781,41],[796,53],[811,31],[827,25],[843,27])
  const sign=u<581?1:-1
  const bank=k([448,-7],[470,-22],[489,26],[511,17],[523,-29],[541,-9],[561,-32],[581,28],[599,-21],[617,8],[630,-4],[642,0])
  const lean=k([461,-8],[474,-11],[489,21],[504,16],[521,9],[538,-22],[566,-13],[584,23],[607,-21],[617,13],[625,-16],[632,14],[651,-3],[674,9],[689,16],[704,2],[726,-4],[758,4],[781,8],[795,-13],[812,-7],[826,6],[843,2])
    +fly*flap(.46)*4.02
  const base=mul(turn(X,Y,yaw),sign)
  const normal=turn(turn(Z,Y,yaw),base,bank)
  const axis=turn(base,normal,lean*sign)
  const up=turn(turn(Y,base,bank),normal,lean*sign)
  const pos=(x:number,y:number,z=0)=>add(add(add(here,axis,x*.01),up,y*.01),normal,z*.01)
  const toes=[-1,1].map((s,i)=>mix(add(add(footCenter,axis,.086*s+.218*tuck),up,.139*tuck),landing(pads[i]!),land))
  const nod=k([427,0],[477,7],[495,13],[514,-18],[530,-15],[574,11],[608,17],[618,14],[626,38],[635,11],[654,-18],[667,-26],[680,-11],[688,-28],[698,-5],[711,-26],[724,-13],[749,2],[764,-14],[788,-6],[794,24],[802,-34],[819,-25],[839,-19])
  const look=k([444,-1],[477,9],[506,-9],[527,5],[587,-11],[621,0],[653,9],[679,-8],[701,7],[739,-8],[784,4],[807,-7],[839,2])
  const shut=blink(u,487,519,613,625,643,676,718,754,793,823)
  const hx=turn(turn(axis,up,look),turn(normal,up,look),nod*sign)
  const hy=turn(up,turn(normal,up,look),nod*sign)
  const hinge=pos(-20,32,12)
  const head=(x:number,y:number)=>add(add(hinge,hx,x/100),hy,y/100)
  const gape=Math.max(...[408,415,468,475,515,602,645,660,697,706,722,758,786,815,822].map(f=>pulse(u,f,2,4.74)))
  const brake=ease(u,598,615)-ease(u,619,636)
  const fan=k([455,.86],[481,.98],[508,.515],[526,.926],[571,.873],[609,1],[625,.962],[644,.265],[679,.211],[719,.436],[752,.317])
  const feather=(i:number,far:boolean)=>{
    const s=far?-1:1
    const f=flap(.168*i+(far?.731:0))
    const fold=(far?-11:5)-25+fan*26+i*(3.6+fan*8.52)+(far?9:0)
    const stroke=3+8.21*i+f*(53+i*1.361)*(1-.68*brake)+brake*16+(far?12:0)
    const along=norm(mix(turn(axis,normal,fold*sign),turn(axis,normal,stroke*sign),fly))
    const width=mul(cross(normal,along),sign)
    const chord=turn(along,width,-s*sign*((22+fan*(32-i*1.7))*(1-.42*fly)+12*brake+.292*bank))
    const root=pos(6+i*1.44,-3+i*1.56,s*(11+(far?7-i:i)*.91))
    const span=(.475+.296*fan+.044*i)*(far?.837:1)*(1+.162*fly)
    return {root,chord:mul(chord,span),width:mul(width,.644),tip:add(root,chord,span*1.12)}
  }
  const tail=k([455,8],[487,17],[508,-21],[539,5],[581,19],[607,-8],[626,-22],[634,12],[657,-2],[703,7],[756,-2])+fly*flap(2.41)*9
  const contact=u>=down?Math.max(...pads.map((p,i)=>dist(p,toes[i]!))):undefined
  return {t,here,normal,axis,up,pos,footCenter,toes,tuck,yaw,lean,nod,gape,fan,flap,flying:fly,tail,shut,look,feather,
    hinge,hx,hy,eye:head(-11,1),beak:head(-61,-11),brooch:pos(11,1,26),contact}
}
export function printBird(q:Bird,c:Camera,pass:Pass='color',host?:{p:Body,plate:Plate}){
  if(host){
    const {p,plate}=host
    const point=(w:V)=>p.place.local(w),vector=(a:V)=>turn(a,Y,-p.place.yaw)
    const relative:Bird={...q,here:point(q.here),pos:(...a)=>point(q.pos(...a)),toes:q.toes.map(point),
      axis:vector(q.axis),normal:vector(q.normal),up:vector(q.up),hx:vector(q.hx),hy:vector(q.hy),
      hinge:point(q.hinge),brooch:point(q.brooch),feather:(i,far)=>{
        const f=q.feather(i,far)
        return {root:point(f.root),tip:point(f.tip),chord:vector(f.chord),width:vector(f.width)}
      }}
    return group('passenger',visitor(plate.view,relative,pass),plate.transform)
  }
  const lens=c.plate({p:[0,0,0],yaw:0,world:p=>p,local:p=>p,vector:p=>p},q.here)
  return group('passenger',visitor(lens.view,q,pass),lens.transform)
}
