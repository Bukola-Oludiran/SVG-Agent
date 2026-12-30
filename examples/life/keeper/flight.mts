/** The same bill touches two objects in two coordinate systems. Use
 * the position of the upper mandible, independent of the lower jaw. */
import {type V,type P,mul,X,Y,Z,tau} from '../../../src/construction/space.ts'
import {type Basis,camera} from '../../../src/construction/life/model.ts'
import {docking} from '../../../src/construction/keeper/dock.ts'
import {approach,visits} from '../../../src/construction/keeper/ratchet.ts'
import {flight,type WingPerformance} from '../passage/flight.mts'
import {visitor} from '../answer/pip.mts'
import {type Frame} from './timeline.mts'
import {type Pair} from './acting.mts'
import {type Voyage} from './camera.mts'
import {beat,soft,pulse,blink,group,matrix2} from './paper.mts'
export const feeding={in:618,land:635,leave:641,out:659}
const wing=(w:number)=>w/10.83+.177*Math.sin(.073*w)+.167*Math.cos(.036*w)
export function mechanics(f:Frame){
  const {t,d}=f,k=beat(t)
  const peck=Math.max(...visits.map(v=>approach(t,v.land,v.leave,v.in,v.out)))
  const drink=approach(t,feeding.land,feeding.leave,feeding.in,feeding.out)
  const drive=k([150,.886],[171,.679],[194,.294],[213,.98],[256,.678],[282,.822],[330,.822],[363,.965],[380,.572],
    [468,.872],[507,.721],[603,.839],[640,.914],[657,1],[680,.48],[695,.895],[733,.971],
    [760,.876],[774,1],[813,.104],[1003,.61],[1080,.25])
  const bob=Math.sin(tau*wing(t-2))*drive
  const lean=k([144,-8],[158,-11],[174,7],[194,17],[206,-13],[235,4],[264,-14],[292,10],[307,-9],[322,5],
    [336,6],[344,-9],[354,1],[366,-2],[379,-19],[391,31],[461,8],[478,19],[499,-18],[517,-6],[597,9],[615,-5],
    [628,5],[639,3],[648,-16],[658,-28],[674,-22],[698,-4],[716,9],[735,-12],[748,-3],[776,-17],
    [792,-31],[940,-5],[1024,-17],[1080,-6])+12.41*peck+18.113*drink+bob*3.597
  const nod=k([150,-12],[161,-2],[171,11],[190,21],[206,-7],[220,12],[263,-7],[293,6],[311,17],
    [322,5],[338,6],[349,16],[362,9],[371,5],[378,-11],[383,10],[395,22],
    [472,-12],[493,26],[511,13],[598,19],[617,11],[629,17],[641,18],[650,-9],[660,-17],
    [683,9],[703,-2],[715,-14],[738,12],[757,8],[765,5],[769,-8],[780,14],[1010,-7],[1050,12])+8.121*peck+2.712*drink
  const heading=k([147,17],[184,-16],[203,28],[218,20],[256,-31],[301,8],[319,10],[346,-1],[359,6],[375,8],[391,25],
    [463,27],[490,1],[521,-7],[590,-2],[615,-6],[634,7],[647,-5],[667,39],[678,19],[694,2],[718,32],[736,5],
    [764,1],[783,-13],[797,34],[1015,53],[1031,26],[1060,-3],[1080,29])
  const bank=k([147,-24],[171,8],[192,39],[204,16],[223,-12],[269,-27],[310,-8],[347,-2],[363,5],[381,-29],
    [456,12],[482,-16],[496,-2],[520,6],[590,-15],[622,7],[641,12],[659,-31],[681,-14],[697,31],[718,17],[739,-7],
    [775,12],[794,37],[1030,-14],[1080,21])+d.wing
  const gape=Math.max(...[172,203,255,312,346,353,379,385,497,505,514,605,614,628,774,787,1051].map(h=>pulse(t,h,3.4,4.36)))
  const opts:WingPerformance={phase:wing,drive,heading,bank,lean,nod,look:-5.9+6.33*Math.sin(t*.12),
    gape,shut:blink(t,164,194,238,287,333,367,490,603,639,710,763,1035),fan:.914+.068*Math.sin(.109*t)-.186*drink,tail:5.54*bob+8.64*Math.sin(.136*t)}
  const q=flight(t,[0,0,0],undefined,0,opts)
  const view=camera(9.43+3.63*Math.sin(t*.036),7.238+8.556*Math.sin(t*.061))
  return {q,view,peck,drink,bob}
}
export const onAir=(id:string)=>['roofs','reveal','jam','offer','spark','flight','unlock','morning'].includes(id)
export function bird(f:Frame,v:Voyage,actors?:Pair){
  const {id,t}=f
  const {q,view,bob}=mechanics(f),k=beat(t)
  const home=id==='offer'||id==='spark',peck=id==='jam'||id==='unlock'
  const sign=home||id==='reveal'||id==='morning'? -1:1
  const from:Basis={x:view.x,y:view.y,z:view.eye}
  const aim=()=>{
    if(home){
      if(!actors)throw Error('Show Ama and the key during the transfer')
      const a=actors.a.plate
      const to:Basis={x:mul(a.view.x,-1),y:a.view.y,z:mul(a.view.eye,-1)}
      const z=a.scale,rest=1-approach(t,635,641,618,659)
      const gap:V=[k([466,4.15],[475,3.467],[487,1.337],[495,.833],[503,1.036],[520,.856],[597,1.18],
          [611,.762],[620,.915],[635,0],[641,0],[648,.326],[658,.854],[672,1.819]),
        k([466,1.613],[482,.74],[494,.458],[509,.757],[520,.619],[597,.762],[609,.663],[620,.846],
          [635,0],[641,0],[650,.656],[659,1.386],[672,3.713])+.061*bob*rest,-.69*rest]
      const dock=docking(from,to,q.beak,actors.stud,gap,1)
      const origin=a.affine([0,0]),[u,v]=a.affine([1,0])
      const cos=(u-origin[0])/z,sin=(v-origin[1])/z
      return {dock,p:a.flat(dock.root),cos,sin,z,goal:actors.gem,target:'jewel'}
    }
    if(peck){

      const project=v.w.v.vector
      const row=(i:number):V=>[project(X)[i]!,project(Y)[i]!,project(Z)[i]!]
      const to:Basis={x:row(0),y:mul(row(1),-1),z:mul(row(2),-1)}
      const z=67.3,hover=1-Math.max(...visits.map(h=>approach(t,h.land,h.leave,h.in,h.out)))
      const gap:V=[k([307,139],[314,69],[321,83],[330,0],[334,0],[342,45],[347,38],[355,79],
        [365,0],[370,0],[379,87],[384,57],[390,132],[739,108],[748,81],[752,86],[761,0],[766,0],[779,83],[797,313]),
        k([307,-46],[317,-18],[323,1],[330,0],[334,0],[342,-22],[354,-8],[365,0],[370,0],[377,-31],[383,-16],[390,-141],
          [739,-23],[749,-18],[756,3],[761,0],[766,0],[778,14],[799,162])+hover*3.86*bob,-31*hover]
      const dock=docking(from,to,q.beak,v.time.spark,gap,z)
      return {dock,p:v.project(dock.root),z:z*v.z/100,goal:v.spark,target:'tooth'}
    }
    const z=k([151,5.46],[165,3.828],[187,2.851],[210,1.337],[211,.648],[237,.574],[265,.441],[306,.604],
      [673,5.94],[689,3.345],[716,2.096],[738,2.53],[1003,1.827],[1023,.685],[1062,.528],[1080,.468])
    const x=k([151,2223],[167,1348],[186,943],[208,297],[210,174],[211,241],[236,605],[260,559],[276,849],[292,1236],[306,1149],
      [673,2094],[686,1302],[699,951],[712,768],[727,1424],[738,1294],[1003,-174],[1022,482],[1038,941],[1059,1517],[1080,1768])
    const y=k([151,352],[167,456],[179,403],[192,634],[208,369],[210,263],[211,243],[227,149],[251,296],[264,224],[276,147],[290,469],[299,412],[306,239],
      [673,788],[689,412],[700,567],[716,364],[728,284],[738,458],[1003,877],[1023,408],[1036,235],[1054,108],[1080,269])
    return {p:[x,y+z*6.1*bob] as P,z,target:'air'}
  }
  const met=aim(),{p:[x,y],z}=met
  const ca=(met.cos??1)*z,sa=(met.sin??0)*z
  const point=(p:V):P=>{const [u,v]=view.pt(p);return [x+sign*ca*u-sa*v,y+sign*sa*u+ca*v]}
  const tip=point(q.beak),pivot=point(q.eye),tail=point(q.pos(39,-9,2))
  const place=(pass:string)=>group('pip',visitor(view,q,pass),matrix2([sign*ca,sign*sa,-sa,ca,x,y]))
  const fire=soft(t,634,642,762,767)
  return {...met,point,tip,pivot,tail,q,view,place,fire,sign}
}
export type Bird=ReturnType<typeof bird>
