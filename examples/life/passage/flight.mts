/** The flight centre, the two feet, the eight feather hinges on each
 * wing and the enamel head are solved before projection. */
import {type V,add,mul,mix,dist,cross,norm,turn,X,Y,Z,tau} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {type Bird} from '../answer/flight.mts'
import {beat,blink,lift} from './timeline.mts'
import {oruRun,road,first,slab,rise,count} from './route.mts'

const flat=(u:number)=>Math.min(count,Math.max(0,(u-first)/slab+.5))*rise
export const water=-.914
export const wingRate=(w:number)=>(w-23.18)/10.69+.174*Math.sin(w*.062)+.293*Math.sin(w*.031)
export const power=(w:number)=>beat(w)([26,1],[43,.94],[64,.47],[82,.957],[125,.84],[151,1],[193,.312],[213,.1],
  [228,.087],[239,.62],[251,1],[283,.858],[312,.39],[336,.92],[360,1],[379,.237],[397,.951],[418,.89],[442,1],
  [483,.77],[508,.97],[537,.4],[556,.96],[590,.69],[631,.832],[666,.403],[686,.95],[705,.83],[729,.148])
export function routeBird(w:number){
  const k=beat(w),lead=k([55,3.65],[86,4.49],[116,5.79],[150,4.87],[180,4.51],[206,4.87],[231,5.72],[262,5.98],
    [290,5.55],[319,5.414],[355,6.051],[379,5.216],[410,4.287],[442,6.38],[486,5.71],[534,5.111],[563,5.721],
    [590,6.048],[634,6.444],[661,7.388],[685,11.74],[703,17.677],[718,25.54])
  const s=oruRun.sAt(w)+lead
  const x=k([43,-.071],[68,-1.854],[91,-2.746],[124,-1.143],[139,-1.886],[167,.874],[190,5.491],[209,11.122],
    [225,12.225],[246,9.331],[263,3.92],[276,-.912],[290,-4.886],[324,-5.292],[341,-4.876],[357,-3.23],[370,-2.479],[389,-.543],[415,-.17],
    [436,-2.062],[459,-1.79],[486,1.166],[509,.661],[537,-.433],[556,.12],[584,2.941],[617,2.068],[639,1.33],
    [659,-.09],[683,-2.48],[702,-.947],[718,0])
  const stroke=power(w)
  const y=k([55,6.112],[73,6.35],[95,5.551],[117,6.661],[141,5.632],[170,4.049],[188,1.856],[208,.229],
    [216,-.354],[221,-.485],[224,-.436],[230,-.053],[244,1.589],[264,4.953],[282,5.91],[295,6.399],[322,6.858],[344,4.989],
    [360,4.497],[377,6.834],[388,5.642],[404,3.847],[422,2.434],[443,2.679],[467,4.2],[491,6.083],
    [521,6.992],[542,7.14],[551,7.36],[566,9.9],[598,11.23],[630,8.881],[651,7.168],[671,9.466],[687,10.114],[700,9.217],[718,5.353])
  const point=road(s,x,flat(s)+y+.112*stroke*Math.sin(tau*wingRate(w)-1.354))
  return {point,s,x,h:point.p[1],lead}
}
/** A new performance can reuse the same hinges, bill and bindings.
 * A nonuniform wing phase still evaluates each feather's own delay. */
export type WingPerformance={
  phase?:(w:number)=>number,drive?:number,heading?:number,bank?:number,lean?:number,
  nod?:number,look?:number,gape?:number,fan?:number,shut?:number,tail?:number
}
export function flight(w:number,here:V,kit?:{pads:[V,V],shift:V},bank=0,c:WingPerformance={}):Bird{
  const k=beat(w),launch=!!kit
  const flying=ease(w,15,32),tuck=ease(w,lift,36)
  const flap=(delay:number)=>Math.sin(tau*(c.phase??wingRate)(w-delay))
  const drive=c.drive??power(w)
  const yaw=k([1,-3],[9,2],[18,-7],[26,-11],[38,16],[49,23],[56,8],[70,-7])
  const lean=c.lean??k([1,1],[9,4],[17,14],[21,11],[28,-21],[43,-8],[56,7],[69,2],[87,-4],[113,-12],[145,5],[179,22],[207,18],[216,29],[222,34],[228,10],[234,-11],[249,-24],[274,-8],
    [311,-1],[349,18],[367,-15],[381,-4],[402,18],[419,5],[445,-8],[469,-22],[496,-13],[520,-4],[552,-18],[588,-9],[612,7],
    [651,-5],[677,-13],[694,9],[710,26],[725,8])+flap(2)*flying*drive*4
  const heading=c.heading??(launch?yaw+0:k([61,66],[92,81],[129,73],[157,87],[183,109],[212,102],[230,94],[251,84],[279,71],[320,73],
    [356,78],[384,86],[410,79],[435,69],[459,89],[481,95],[538,91],[573,99],[630,94],[668,80],[695,104],[720,93]))
  const twist=c.bank??k([1,0],[25,0],[42,7],[59,-9],[76,4],[112,-8],[150,7],[171,-21],[207,-11],[222,-5],[243,17],[272,6],[294,-7],[337,4],
    [357,14],[381,-12],[416,6],[447,10],[489,-18],[538,11],[566,4],[609,10],[656,0],[681,-18],[715,8])+bank
  const p=turn(X,Y,heading)
  const normal=turn(turn(Z,Y,heading),p,twist)
  const axis=turn(p,normal,lean),up=cross(normal,axis)
  const pos=(x:number,y:number,z=0)=>add(add(add(here,axis,x/100),up,y/100),normal,z/100)
  const footCenter=kit?add(mix(...kit.pads),kit.shift):pos(0,-37)
  const toes=([-1,1] as const).map((s,i)=>{
    const toe=pos(s*8+14,-25,s*5)
    return kit?mix(add(kit.pads[i]!,kit.shift),toe,tuck):toe
  })
  const nod=c.nod??k([1,-3],[8,-16],[15,21],[21,14],[29,5],[38,-11],[54,-11],[69,-3],[82,7],[107,13],[119,-11],[145,4],
    [177,21],[207,13],[216,24],[221,29],[225,6],[230,-18],[239,2],[274,-10],[297,4],[317,16],[334,2],[365,7],[383,-2],[402,11],[423,4],
    [456,7],[475,-4],[527,6],[561,-3],[608,7],[667,3],[702,-5])
  const look=c.look??k([1,-5],[9,-14],[18,0],[32,-7],[51,5],[87,-3],[121,-18],[147,4],[207,-6],[238,-12],[259,2],[278,-11],
    [324,-6],[349,1],[371,-8],[403,4],[425,-8],[473,-1],[506,-9],[581,3],[632,-12],[667,6],[702,-9])
  const hz=turn(normal,up,look),hx=turn(turn(axis,up,look),hz,nod),hy=turn(up,hz,nod)
  const hinge=pos(-20,32,12)
  const head=(x:number,y:number)=>add(add(hinge,hx,x/100),hy,y/100)
  const gape=c.gape??k([1,0],[6,.14],[9,.936],[13,.09],[17,.798],[21,0],[76,0],[82,.68],[86,0],[110,0],[118,.88],[123,0],
    [240,0],[249,.71],[254,0],[259,.534],[263,0],[318,0],[324,.92],[329,.09],[334,.66],[340,0],
    [431,0],[437,.91],[442,0],[591,0],[603,1],[610,0],[619,.881],[625,0],[671,0],[678,.822],[682,0])
  const fan=c.fan??k([1,.262],[9,.531],[17,.255],[24,.973],[33,.727],[50,1],[89,.765],[119,.9],[150,.832],[208,.932],[218,.952],
    [239,1],[308,.781],[352,.87],[380,1],[396,.828],[435,.96],[516,.775],[548,1],[640,.788],[682,.98],[701,.883])
  const shut=c.shut??blink(w,14,37,97,134,184,222,275,333,371,424,473,525,584,655,698)
  const feather=(i:number,far:boolean)=>{
    const s=far?-1:1,j=i/7
    const angle=(far?-11:8)-22+fan*26+i*(3.6+fan*8.88)+(far?8:0)
    const folded=turn(axis,normal,angle)
    const chord=turn(folded,cross(normal,folded),-s*(16+fan*(30-i*1.7)))
    const cycle=flap(i*.227+(far?.34:0))
    const sweep=11+i*7.49+(1-drive)*9
    const lift=22+drive*(61+9*j)*cycle+9*j+(far?6:0)
    const wing=turn(mul(normal,s),axis,-s*lift)
    const out=norm(add(mul(axis,Math.cos(sweep*Math.PI/180)),wing,Math.sin(sweep*Math.PI/180)))
    const span=norm(mix(chord,out,flying))
    const cut=norm(cross(normal,span))
    const blade=norm(mix(cross(normal,folded),norm(add(cut,turn(up,axis,-s*(30*cycle-4)),.385)),flying))
    const root=pos(6+i*1.44,-3+i*1.56,s*(11+(far?7-i:i)*.91))
    const length=(.475+.306*fan+.044*i)*(far?.832:1)*(1+flying*(.356+.152*j))
    return {root,chord:mul(span,length),width:mul(blade,.644+.308*flying),tip:add(root,span,length*1.12)}
  }
  const tail=c.tail??k([1,0],[12,4],[19,-12],[29,15],[43,-9],[55,8],[69,12],[127,-6],[186,-9],[217,-15],[236,-5],
    [261,2],[326,-8],[369,6],[387,-6],[421,1],[448,14],[470,-6],[533,4],[570,-8],[628,7],[689,-7],[711,9])+flying*flap(2.8)*drive*9
  const contact=kit&&w<=lift?Math.max(...kit.pads.map((p,i)=>dist(p,toes[i]!))):undefined
  return {t:w+599,here,normal,axis,up,pos,footCenter,toes,tuck,yaw:heading,lean,nod,gape,fan,flap,flying,tail,shut,look,feather,
    hinge,hx,hy,eye:head(-11,1),beak:head(-61,-11),brooch:pos(11,1,26),contact}
}
export function spring(t:number,pads:[V,V]){
  const k=beat(t)
  const shift:V=[k([lift,0],[37,-.185],[45,-.849],[52,-.162],[59,.585],[66,-1.77],[70,-5.14]),
    k([lift,0],[34,.827],[40,1.154],[51,.58],[57,.237],[69,.69]),
    k([lift,0],[35,1.172],[48,3.439],[56,4.665],[70,6.44])]
  const height=k([1,.37905982322],[8,.408],[19,.263],[26,.451],[33,.379])
  const here=add(add(mix(...pads),shift),Y,height)
  return flight(t,here,{pads,shift})
}
export function runBird(w:number,bank=0){
  const route=routeBird(w)
  const q=flight(w,[0,0,0],undefined,bank)
  return {...route,q,eye:route.point.world(q.eye)}
}
