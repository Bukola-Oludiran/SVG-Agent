/** Independent of every lens and paint choice. A comparison is a
 * second take of the catch. In the film the star always has weight. */
import {z} from 'zod'
import {type V,mix,add,mul,sub} from '../../../src/construction/space.ts'
import {type FaceKey,cast,blink,ease,pulse,at} from '../station/company.mts'
import {catchLamp,pilot} from './oru.mts'
import {friend,call} from './ama.mts'
import {lantern,type Load} from './motion.mts'
import {range,study,contact} from './shots.mts'
export {range}

export const takeSchema=z.object({
  performance:z.enum(['film','aisle','wing']).default('film'),
  load:z.enum(['light','heavy']).default('heavy'),
  pass:z.enum(['color','lines','flat','silhouette']).default('color')
}).strict().refine(v=>v.performance!=='film'||v.load==='heavy'&&v.pass==='color',
  {message:'For the load study or construction passes choose aisle or wing'})
export type Take=z.input<typeof takeSchema>
export const limit=(take:Take)=>takeSchema.parse(take).performance==='film'?range.end:study.last-study.first+1
export const clock=(row:number,take:Take)=>takeSchema.parse(take).performance==='film'?row:row+study.first-1
const oru:FaceKey[]=[
  [170,'smile',.91,.445],[231,'smile',.864,.319],[247,'question',.641,.086],[275,'question',.813,.22],
  [297,'hush',.514,.087],[321,'alarm',.76,.414],[365,'question',.528,.244],[397,'alarm',.82,.53],
  [433,'hush',.64,.107],[449,'worry',.929,.128],[472,'alarm',.89,.483],[495,'worry',.87,.107],
  [515,'hush',.921,.02],[529,'hush',.954,.035],[536,'alarm',.932,.506],[545,'worry',1,.305],
  [559,'hush',.974,.052],[573,'worry',.864,.164],[602,'worry',.77,.069],[637,'question',.752,.179],
  [695,'hush',.682,.037],[719,'question',.744,.156],[757,'alarm',.7,.322],[787,'question',.468,.27],
  [819,'hush',.557,.046],[849,'question',.754,.227],[866,'worry',.586,.074],[889,'question',.469,.103],
  [909,'smile',.834,.112],[933,'hush',.831,.019],[955,'worry',.738,.06],[990,'hush',1,.029],
  [1025,'worry',.736,.101],[1057,'hush',.841,.152],[1079,'alarm',.945,.499],[1109,'question',.58,.174],
  [1146,'hush',.52,.047],[1161,'smile',.69,.219],[1180,'smile',1,.511],[1206,'smile',.908,.123],[1232,'smile',1,.296]]
const ama:FaceKey[]=[
  [165,'smile',.967,.394],[199,'smile',.924,.203],[215,'question',.748,.118],[234,'alarm',.897,.537],
  [245,'worry',.827,.186],[257,'hush',.71,.061],[265,'alarm',.831,.587],[284,'worry',.733,.178],
  [304,'alarm',.863,.379],[372,'hush',.552,.058],[406,'question',.701,.351],[453,'worry',.714,.087],
  [488,'alarm',.806,.342],[527,'hush',.656,.108],[549,'alarm',1,.613],[584,'worry',.957,.218],
  [627,'worry',.894,.132],[701,'question',.655,.192],[764,'alarm',.74,.403],[790,'question',.746,.162],
  [821,'hush',.559,.076],[837,'smile',.75,.192],[852,'smile',.806,.323],[872,'hush',.511,.024],
  [886,'smile',1,.532],[908,'smile',.89,.161],[950,'question',.581,.139],[1013,'worry',.548,.07],
  [1052,'question',.664,.192],[1089,'alarm',.785,.524],[1122,'smile',.784,.333],[1150,'smile',.956,.196],
  [1185,'smile',1,.624],[1203,'smile',.859,.177],[1225,'smile',.983,.41]]

export function comet(t:number):V{
  const c=at(t)
  return [c([180,-2.67],[243,1.686],[320,5.212],[358,4.796],[385,2.383]),
    c([180,10.2],[259,12.8],[327,9.6],[365,7.73],[385,6.16]),
    c([180,12],[253,9],[337,5.17],[373,2.816],[385,1.54])]
}
export const outside:V=[9.82,13.42,17.27]
export function act(t:number,load:Load='heavy'){
  const choice=t<=contact?'heavy':load
  const lamp=lantern(t,load),p=pilot(t,choice),q=friend(t)
  const a=catchLamp(p,lamp,choice),b=call(t,q)
  const vision=add(lamp.center,mul(sub(lamp.bar.center,lamp.center),.117))
  const upper=mix(vision,lamp.bar.center,ease(t,427,443)-ease(t,533,554))
  const oruMark=mix(mix(comet(t),q.eye,ease(t,233,242)-ease(t,284,293)),upper,ease(t,337,375))
  const together=mix(oruMark,q.eye,ease(t,823,833)-ease(t,905,914))
  const lift=mix(together,outside,ease(t,870,882)-ease(t,891,903))
  const focus=mix(lift,outside,ease(t,1068,1098))
  const eye=mix(mix(outside,comet(t),ease(t,193,207)),p.eye,ease(t,232,240)-ease(t,269,281))
  const strain=mix(mix(eye,vision,ease(t,343,379)),p.eye,ease(t,431,444)-ease(t,499,517))
  const glow=mix(strain,outside,ease(t,788,805)-ease(t,819,828))
  const returnLook=mix(glow,p.eye,ease(t,823,829)-ease(t,845,854))
  const direction=mix(returnLook,outside,ease(t,849,862)-ease(t,890,905))
  const follow=mix(direction,outside,ease(t,1074,1114))
  const lids=blink(t,193,240,279,337,416,458,498,543,580,621,709,772,836,864,904,947,1005,1075,1103,1156,1198)
  const breath=blink(t,173,210,239,273,327,398,456,507,538,571,613,675,747,791,831,859,908,936,983,1048,1079,1115,1152,1201)
  const oruRole=cast(p,a,{time:t,keys:oru,blink:lids,focus:p.place.local(focus),drop:3.36*Math.sin(t*.141)+
    6*pulse(t,557,19,14)-4*pulse(t,786,21,14)+9*pulse(t,956,17,22),eyeTravel:.188,lead:'right'})
  const amaRole=cast(q,b,{time:t,keys:ama,blink:breath,focus:q.place.local(follow),drop:4*Math.sin(t*.104)+
    7*pulse(t,257,15)-4*pulse(t,857,11)+5*pulse(t,1146,25),eyeTravel:.17,lead:'left'})
  return {t,load,lamp,oru:oruRole,ama:amaRole}
}
export type Frame=ReturnType<typeof act>
