/** Oru carries the bow in her right hand at the end of VII. The
 * captain takes the shaft with her left. At no time does the key
 * teleport across a cut, change scale or rotate with the camera. */
import {type Body,type Arc,motion,at,arc,ease,mix,loose} from './company.mts'
import {towardGlass} from './carriage.mts'
import {counter,opening} from './blocking.mts'
import {type HandBack,approach,gesture,perform,carry,follow,within,onStage,exchange,relax,pointAt} from '../../../src/construction/performance/actions.ts'
import {type Position} from '../../../src/construction/winding/grip.ts'
import {spin,apply,change,reverse,unit} from '../../../src/construction/handoff/geometry.ts'
import {receivingPose} from '../../../src/construction/handoff/grip.ts'
import {localHand} from '../../../src/construction/performance/touch.ts'
import {sub} from '../../../src/construction/space.ts'

export const plan=(delay=0):HandBack=>({prop:'clock-key',give:{actor:'oru',grip:'bow'},take:{actor:'sena',grip:'shaft'},
  meet:230,close:239,transfer:249,release:260+delay,clear:273+delay})
export const unload=618
export const landed=621

/** Set a carry by the palm. Invert its rigid contact frame to place
 * the key. Use the same solution on every supporting exposure. */
export function shaftCarry(p:Body,arc:Arc){
  const spec=receivingPose(1,0,p.who)
  const held=gesture(p.stance.job,'left',arc)
  const basis=change(unit,v=>apply(held.basis,reverse(spec.basis,v)))
  const center=sub(held.wrist,apply(basis,spec.wrist))
  return {center,basis,pole:held.pole}
}
function office(t:number,p:Body){
  return shaftCarry(p,motion(t,[
    [247,17,74,.216,-.377,-79,.25],[278,2,94,.177,-.512,-84,.43],
    [297,-5,101,.197,-.396,-72,.39],[307,-11,89,.233,-.434,-70,.43],
    [323,35,74,.221,-.168,-58,.43],[344,45,63,.296,-.035,-58,.43],
    [366,44,62,.275,-.066,-61,.43],[381,36,72,.266,-.115,-57,.43],
    [403,3,95,.257,-.287,-69,.43],[423,-6,102,.236,-.332,-71,.43],
    [528,-9,97,.238,-.389,-68,.43],[555,-18,87,.312,-.214,-67,.43],
    [587,-11,96,.248,-.192,-63,.43],[616,-15,94,.325,-.152,-67,.43],
    [626,-21,88,.353,-.047,-57,.43],[646,-9,102,.34,-.092,-65,.43],
    [677,-6,100,.293,-.248,-77,.43],[711,-7,104,.217,-.175,-76,.43],
    [733,24,82,.222,-.147,-67,.43],[757,48,62,.25,.102,-63,.43],[780,42,68,.28,.095,-57,.43],[781,-6,94,.31,-.343,-77,.43],[798,-17,85,.326,-.303,-71,.43],[809,-12,96,.264,-.344,-77,.43],[840,-10,103,.281,-.32,-72,.43]]))
}
function offer(t:number){
  const c=at(t)
  return onStage({center:[c([185,-.14],[215,-.084],[229,-.035],[242,.011],[250,.061],[263,.111],[285,.161]),
    c([185,5.299],[210,5.376],[229,5.517],[239,5.501],[246,5.382],[251,5.417],[261,5.531],[274,5.485]),
    c([187,1.391],[213,1.514],[239,1.469],[253,1.536],[265,1.484],[277,1.344])],
    basis:spin([c([190,-19],[228,-22],[247,-21],[257,-18],[278,-14]),
      c([190,-10],[223,-7],[239,-11],[251,-10],[264,-12],[280,-15]),
      c([190,-13],[229,-11],[244,-13],[255,-14],[269,-8],[282,-3])])},counter)
}
function out(t:number,a:Body){
  const c=at(t)
  const y=c([1,.453],[18,.465],[39,.385],[51,.536],[58,.438],[70,.621],[79,.471],[93,.522],[141,.482],[169,.644],[193,.559],[211,.737])
  const x=c([1,-.554],[21,-.582],[53,-.456],[71,-.506],[89,-.386],[143,-.402],[169,-.296],[190,-.307],[213,-.195])
  const z=c([1,1.3202],[29,1.349],[52,1.406],[66,1.352],[88,1.417],[121,1.376],[154,1.344],[181,1.467],[210,1.738])
  const pose=carry(a.stance.job,[x,y,z],[c([1,-54.6],[54,-51],[86,-57],[133,-53],[185,-59],[213,-64]),
    c([1,-20.5],[52,-22],[83,-17],[137,-18],[168,-23],[214,-13]),c([1,-16.1],[43,-8],[60,-13],[82,-10],[151,-12],[183,-17],[214,-8])])
  return onStage(pose,a.place)
}
export function brass(t:number,a:Body,b:Body,delay=0){
  const x=plan(delay),load=exchange(x,t)
  const give=ease(t,187,224),take=ease(t,x.release+3,294+delay)
  const destination=take?office(t,b):undefined
  const world=offer(t)
  const key:Position=destination?follow(world,onStage(destination,b.place),take,[.104,.092,.155]):
    give<1?follow(out(t,a),world,give,[.123,.086,.091]):world
  return {x,load,key,at:pointAt(key),destination,take}
}
const oruLeft=(t:number)=>motion(t,[
  [18,24,54,.17,.147,-79,.13],[39,-11,42,.208,.066,-45,.302],[55,-24,38,.245,.031,3,.43],
  [70,3,49,.295,-.007,4,.38],[85,-13,37,.289,.102,5,.26],[159,-17,33,.224,.08,9,.38],
  [192,-12,43,.237,.09,8,.42],[217,-19,38,.262,.063,7,.279],[249,-23,39,.224,.101,1,.334],
  [286,-12,31,.192,.104,11,.4],[306,12,49,.213,-.038,19,.51],[323,-21,38,.272,.148,18,.27],
  [344,-15,31,.207,.095,9,.36],[402,-9,39,.262,.073,13,.43],[429,-14,26,.238,.099,8,.29],
  [589,-22,33,.239,.154,9,.44],[631,4,47,.258,.019,13,.36],[696,-14,32,.202,.062,6,.39]])
const oruRight=(t:number)=>motion(t,[
  [257,9,76,.223,-.138,-4,.09],[276,13,67,.222,-.148,-6,.205],[288,-3,59,.221,-.073,6,.239],
  [305,-17,45,.284,.049,6,.391],[322,8,56,.206,-.041,9,.49],[337,-18,48,.228,.036,12,.361],
  [375,-11,37,.234,.073,12,.329],[409,-2,47,.202,.038,13,.187],[430,2,82,.187,-.247,22,.612],
  [560,0,76,.239,-.233,16,.479],[602,4,103,.251,-.128,19,.441],[628,5,109,.274,-.127,17,.41],
  [652,8,79,.254,-.29,12,.539],[691,-16,38,.238,.077,14,.41],[740,-7,42,.274,.068,11,.35]])
const sentinel=(t:number,side:1|-1)=>{
  const c=at(t),j=side*c([1,1],[133,-2],[155,21],[176,-23],[198,13],[212,-6],[228,0])
  return arc(-9+j,22+.37*Math.abs(j),.234+.056*ease(Math.abs(j),0,22),.106,.35*j+5,.34+.009*Math.abs(j))
}
/** The captain makes a compact invitation, then absorbs the landing
 * through wrist, elbow, scapula and knees before lifting Pip to eye level. */
export function rightArm(t:number){
  if(t<219)return sentinel(t,-1)
  return motion(t,[
    [219,-9,22,.234,.106,5,.34],[244,-17,29,.255,.083,3,.34],[283,-10,28,.22,.079,8,.36],
    [316,-14,31,.259,.114,5,.419],[350,-18,31,.194,.041,4,.419],[391,-8,32,.22,.044,8,.329],
    [416,-12,35,.245,.078,13,.436],[529,-9,29,.231,.135,8,.438],[543,-26,46,.264,.113,-6,.597],
    [554,-14,64,.267,.016,-21,.569],[566,-8,85,.201,-.042,-36,.58],[577,-16,98,.244,.024,-41,.61],
    [590,33,57,.324,.202,-90,.083],[597,29,61,.288,.145,-94,.07],[610,32,58,.275,.175,-92,.052],
    [620,33,57,.251,.123,-91,.064],[625,26,61,.282,.122,-90,.148],[632,31,59,.237,.109,-89,.108],
    [645,39,51,.218,.078,-84,.127],[666,58,34,.221,-.024,-83,.135],[684,59,33,.155,-.094,-86,.159],
    [702,56,33,.132,-.136,-88,.111],[726,49,40,.195,-.051,-85,.123],[751,38,52,.17,.028,-90,.139],
    [780,39,51,.184,.009,-87,.133],[781,55,35,.528,.152,-87,.153],[794,47,43,.513,.169,-87,.146],[813,53,36,.491,.158,-83,.158],[839,51,38,.487,.178,-84,.14]])
}
export function loadPlayers(t:number,a:Body,b:Body,h:ReturnType<typeof brass>){
  const {key,x,load,take,destination}=h
  const right=rightArm(t),left=oruLeft(t)
  function runner(){
    if(t>=781){
      const {left,right}=towardGlass(t)
      return loose(a,left,right)
    }
    if(t>=302+x.release-260)return loose(a,left,oruRight(t))
    const prop=within(key,a.place),job=a.stance.job
    const arm=()=>{
      if(t>=53)return left
      const u=ease(t,17,53),free=gesture(job,'left',left),held=localHand(opening.touch!.one,a.place)
      const old=opening.oru.actor.left
      return {hand:relax(held,free,u,[.101,.17,-.023]),pole:mix(old.chain.b,free.pole,u),follow:1}
    }
    function withdraw(){
      if(t<=x.release)return
      const away=load.away
      const loose=approach(a.who,'bow',prop,[-.679*away,-.073*away,.258*away])
      const free=gesture(job,'right',oruRight(t))
      const u=ease(t,x.release+4,x.release+42)
      return {hand:relax(loose,free,u,[-.081,-.036,.175]),pole:free.pole,follow:u}
    }
    return perform(job,{prop,load,other:arm(),release:withdraw()})
  }
  function captain(){
    const l=sentinel(t,1)
    if(t<=197)return loose(b,l,right)
    const job=b.stance.job,prop=within(key,b.place)
    function request(){
      if(t>=x.meet)return
      const shift=1-ease(t,216,x.meet)
      const align=approach(b.who,'shaft',prop,[.558*shift,-.306*shift,-.212*shift])
      const free=gesture(job,'left',l)
      const u=ease(t,197,224)
      return {hand:relax(free,align,u,[.124,.031,.336]),pole:free.pole,follow:1-u}
    }
    return perform(job,{prop,load,other:right,release:request(),pole:destination?.pole,follow:take})
  }
  return {o:runner(),s:captain()}
}
export function amaArms(t:number,a:Body){
  const job=a.stance.job
  const left=motion(t,[
    [1,-18,27,.239,.083,-2,.36],[24,-15,31,.238,.095,1,.37],[56,2,49,.252,.049,8,.397],
    [83,-24,47,.333,.072,6,.373],[98,-8,42,.309,.042,7,.34],[125,-15,31,.231,.067,7,.373],
    [149,3,45,.209,.017,12,.421],[176,-17,34,.281,.102,9,.38],[196,-12,31,.263,.089,2,.391],
    [240,-18,29,.225,.067,4,.387],[316,-14,41,.203,.104,3,.369],[396,-8,43,.264,.061,17,.291],
    [426,4,74,.22,-.112,16,.368],[574,-4,62,.23,-.04,14,.402],[613,14,77,.255,-.304,22,.227],
    [638,-4,86,.207,-.219,17,.358],[698,-13,42,.234,.049,13,.348],[780,-15,39,.255,.034,14,.357],[781,-11,71,.281,-.14,13,.31],[794,-8,83,.376,-.209,24,.31],[807,1,99,.34,-.248,28,.21],[829,17,95,.443,-.124,27,.165],[843,14,105,.444,-.187,34,.15]])
  const right=motion(t,[
    [1,-5,113,.108,-.288,41,.099],[16,-5,113,.108,-.288,41,.099],[28,-5,102,.224,-.187,28,.24],
    [47,-19,66,.262,.023,17,.343],[63,-26,42,.233,.171,6,.453],[86,5,55,.216,-.054,13,.421],
    [109,-7,46,.237,.043,15,.328],[147,-18,33,.256,.099,14,.42],[176,1,41,.221,.079,9,.397],
    [216,-9,41,.239,.09,9,.365],[264,-11,29,.263,.115,9,.357],[297,2,56,.205,.044,14,.471],
    [357,6,84,.227,-.193,26,.426],[408,2,92,.255,-.236,21,.451],[433,2,87,.206,-.13,22,.391],
    [572,6,75,.229,-.11,9,.356],[622,11,88,.217,-.226,21,.495],[681,-11,42,.26,.06,13,.312],[780,-13,41,.262,.063,13,.325],[781,4,78,.276,-.267,24,.375],[795,-7,74,.28,-.201,17,.39],[813,3,82,.29,-.224,31,.276],[839,11,93,.309,-.333,21,.354]])
  // Give the bishop sleeves room to swing past the apron welt.
  for(const arm of [left,right])arm.out+=ease(t,1,17)*Math.max(0,.354-.87*arm.out)
  // The raised left knee carries the facing outward on the second step.
  const clearance=ease(t,61,75)-ease(t,93,103)
  left.out+=.246*clearance
  left.inward+=.227*clearance
  if(t>=49)return loose(a,left,right)
  const u=ease(t,16,49),free=gesture(job,'right',right),held=localHand(opening.touch!.two,a.place)
  const start=opening.ama.actor.right
  const hand=relax(held,free,u,[-.223,.427,.067])
  return loose(a,left,{spec:hand.spec,pole:mix(start.chain.b,free.pole,u)})
}
