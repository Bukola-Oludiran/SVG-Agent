import {type V,add,clamp,lerp} from '../../../src/construction/space.ts'
import {type HandSpec,type Joint} from '../../../src/construction/handoff/hand.ts'
import {axes} from '../../../src/construction/handoff/geometry.ts'
import {type Aim} from '../../../src/construction/life/model.ts'
import {type Step,footAt} from '../../../src/construction/winding/step.ts'
import {wield} from '../../../src/construction/winding/reach.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {stand} from '../../../src/construction/response/stage.ts'
import {openArms,seats} from '../../../src/construction/response/support.ts'
import {shot} from '../poses.mts'
import {beat,land} from './timeline.mts'

export type View=Pick<Aim,'quality'|'pass'|'azimuth'|'elevation'>
const offset=-.248
const defaultStep:Step={start:{under:[-3.763+offset,0,.943],yaw:27},stop:{under:[-3.763+offset,0,.943],yaw:27},
  lift:620,leave:624,land:640,settle:645,rise:.213,sideways:-.11,push:16,strike:8}
const step:Step={...defaultStep,start:{under:[-3.18+offset,0,.048],yaw:57},stop:{under:[-2.89+offset,0,.241],yaw:49},
  lift:262,leave:268,land:289,settle:295,sideways:.088}
export function receive(t:number,energy=1){
  const k=beat(t)
  // A fast downstroke followed by a much smaller rebound. Start late
  // enough to see the actual meeting of the feet and glove.
  const weight=ease(t,land,land+4)
  const yieldBy=energy*k([land,0],[land+6,-.246],[land+15,.049],[land+24,-.016],[land+34,0])
  const wrist:V=[
    k([1,-3.77],[93,-3.647],[118,-3.592],[141,-3.485],[151,-3.55],[172,-3.43],[188,-3.32],[215,-3.444],
      [235,-3.628],[250,-3.395],[267,-3.197],[278,-3.262],[296,-2.72],[317,-2.17],[332,-2.014],[346,-2.107],
      [354,-2.053],[360,-2.094],[381,-2.025],[405,-2.095],[445,-2.093],[485,-2.137],[509,-2.062],[543,-2.12],[578,-2.035],[600,-2.052]),
    k([1,4.777],[73,4.924],[118,5.142],[147,5.318],[164,5.235],[192,5.446],[216,5.584],[234,5.326],
      [243,5.66],[251,5.729],[267,5.56],[280,5.402],[295,5.475],[316,5.963],[332,6.132],[342,6.075],
      [354,6.123],[380,6.071],[407,6.173],[443,6.182],[470,6.101],[507,6.129],[542,6.082],[575,6.17],[600,6.161])+yieldBy,
    k([1,1.642],[91,1.66],[128,1.724],[147,1.849],[168,1.73],[203,1.864],[228,1.751],[241,1.93],[258,1.91],
      [279,1.8],[298,2.017],[323,1.956],[345,1.822],[354,1.874],[365,1.942],[387,1.904],[464,1.88],[531,1.894],[600,1.817])]
  // Unfold the arm across the body. The reach is measured from the
  // moving shoulder, including its travel under the collar.
  const unfold=ease(t,290,334)
  wrist[0]+=offset*(1-unfold)-.058*unfold-.074*(ease(t,382,436)-ease(t,477,518))
  wrist[1]+=.557*(ease(t,245,274)-ease(t,295,332))-.121*unfold
  wrist[2]-=.116*unfold
  const drawIn=k([381,0],[413,.346],[459,.808],[482,1],[502,.652],[520,.193],[544,.09],[570,.221],[600,.389])
  wrist[0]-=.123*drawIn
  wrist[1]-=.228*drawIn
  wrist[2]+=.076*drawIn
  const yaw=k([1,41],[130,21],[170,12],[200,33],[241,8],[268,13],[282,14],[307,3],[331,5],[370,1],[470,1],[514,-5],[600,-2])
  const lift=k([1,-9],[130,27],[176,18],[220,32],[241,51],[266,36],[286,24],[301,18],[316,14],[337,12],[350,4],[365,5],[391,2],[463,11],[534,1],[583,5])+yieldBy*27
  const bank=k([1,-64],[130,-75],[177,-65],[209,-47],[237,-129],[261,-88],[284,-44],[308,16],[336,6],[352,9],[373,3],[472,4],[526,9],[598,4])
  const curl=k([1,.41],[113,.59],[135,.792],[161,.887],[199,.53],[230,.264],[243,.37],[271,.86],[286,.742],[319,.05],[334,.108],[351,0],[361,.121],[382,.052],[416,.052],[551,.081],[600,.041])
  // Close the little finger first. The index stays out a little longer.
  const open=(q:number,i:number)=>i===0?q*.69:clamp(q*(.85+.123*i))
  const fingers=([[-9,6,10,4],[-1,4,12,6],[5,6,15,7],[11,11,16,9]] as Joint[]).map(([s,a,b,c],i)=>{
    const f=open(curl,i)
    return [s*(1-.735*f),lerp(a,58+i*4,f),lerp(b,93,f),lerp(c,45,f)]
  }) as HandSpec['fingers']
  const palm:HandSpec={side:'right',wrist,basis:axes(yaw,lift,bank),size:.798,
    cup:.22+.32*curl,tension:.19+.48*curl+.2*weight,thumb:[24+46*curl,42+8*curl,14+8*curl,11+6*curl],fingers}
  return {palm,weight,yieldBy}
}
export function oru(t:number,view:View,energy=1){
  const k=beat(t)
  const {palm,weight,yieldBy}=receive(t,energy)
  const root:V=[
    k([1,-3.521],[95,-3.461],[122,-3.349],[153,-3.323],[187,-3.36],[214,-3.486],[237,-3.615],[262,-3.633],[277,-3.59],[299,-3.392],[334,-3.283],[369,-3.241],[402,-3.276],[467,-3.323],[526,-3.264],[578,-3.23],[600,-3.252])+offset,
    k([1,3.811],[88,3.834],[115,3.787],[147,3.832],[164,3.76],[178,3.846],[205,3.82],[234,3.486],[244,3.589],[259,3.677],[279,3.821],[293,3.744],[325,3.825],[359,3.845],[366,3.784],[380,3.824],[494,3.812],[547,3.774],[583,3.832]),
    k([1,.514],[132,.575],[205,.585],[240,.557],[281,.663],[314,.716],[363,.744],[397,.704],[477,.675],[553,.714],[600,.698])]
  const pelvis:V=[k([1,47],[161,43],[201,50],[235,33],[278,35],[304,44],[402,43],[459,39],[531,43]),k([1,1],[157,3],[231,6],[302,1],[369,2],[498,1]),0]
  const ribs:V=[k([1,-9],[141,-3],[195,-6],[234,-17],[254,-13],[291,-1],[324,6],[361,4],[399,3],[475,4],[525,6],[589,4]),
    k([1,1],[130,6],[160,4],[190,-1],[221,-7],[234,8],[253,-5],[284,-2],[314,4],[331,1],[366,5],[397,1],[472,-2],[511,3],[542,6],[568,1],[600,2]),
    k([1,0],[115,2],[147,-3],[193,1],[230,9],[243,10],[270,5],[293,-2],[324,-1],[362,0],[388,1],[460,2],[548,2],[580,1])]
  const head:V=[
    k([1,61],[109,55],[128,49],[144,53],[157,55],[182,62],[213,58],[228,40],[240,31],[254,39],[271,48],[283,40],[303,41],[322,44],[349,41],[368,44],[393,42],[436,43],[456,42],[478,51],[491,52],[515,40],[539,42],[572,43],[600,42]),
    k([1,-2],[119,-1],[142,-8],[159,-5],[173,-12],[201,-15],[223,-23],[234,-11],[240,1],[254,-15],[269,-18],[278,-13],[288,4],[296,7],[306,-9],[327,-13],[342,-10],[357,0],[363,11],[375,2],[388,6],[419,2],[453,4],[478,1],[493,-5],[517,4],[526,1],[542,13],[550,12],[566,0],[573,-3],[600,3]),
    k([1,2],[121,-3],[142,-9],[154,-8],[167,-1],[201,-6],[220,4],[235,13],[253,5],[271,-5],[290,4],[310,-4],[338,-6],[361,2],[383,-6],[415,-10],[448,-6],[477,2],[490,5],[503,4],[520,-6],[541,-4],[564,-8],[600,-5])]
  const actor=shot('oru',22,0,{...view,stroke:.886,scarf:'none',seat:'none',prop:'none'})
  const feet={left:footAt(step,t),right:footAt(defaultStep,t)}
  const stance=stand(actor,{root,pelvis,ribs,feet,spread:4},head)
  const placement:V=[k([1,.992],[195,1.059],[240,1.224],[295,1.101],[348,1.102],[410,1.053]),k([1,.207],[191,.193],[231,.884],[281,.32],[317,.285],[372,.331],[463,.302],[547,.353],[583,.317]),k([1,-.107],[170,-.03],[238,.382],[303,-.32],[358,-.23],[406,-.384],[560,-.138],[590,-.174])]
  const off:HandSpec={side:'left',wrist:add(root,placement),size:.798,basis:axes(148,-74,92),
    thumb:[23,37,11,14],cup:.32,tension:.11,fingers:[[6,21,22,8],[1,24,24,11],[-4,30,31,17],[-9,37,39,12]]}
  const grip=openArms('oru',palm,off,weight)
  const pose=wield(stance.job,grip)
  return {...pose,stance,t,pads:seats(grip),yieldBy,weight}
}
