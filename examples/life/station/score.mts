/** The Last Passenger. Keep the photograph, the exposure and the physical
 * action independent. Times are one-based drawing numbers at 30 fps. */
import {z} from 'zod'
import {type FaceKey,type Beat,type Body,type V,pulse,ease,mix,add,blink,cast,at,captain} from './company.mts'
import {deck} from './carriage.mts'
import {chief,pilot,maker,gate,opening} from './blocking.mts'
import {brass,loadPlayers,amaArms,landed} from './exchange.mts'
import {bird,roost} from './pip.mts'
import {sub,cross,mul,Y} from '../../../src/construction/space.ts'
export const range={start:1,end:1110,fps:30}
export const takeSchema=z.object({
  releaseDelay:z.number().int().min(0).max(6).default(0),
  arrivalDelay:z.number().int().min(0).max(4).default(0),
  performance:z.enum(['film','turn','exchange']).default('film'),
  pass:z.enum(['color','lines','flat','silhouette']).default('color')
}).strict()
export type Take=z.input<typeof takeSchema>
const oru:FaceKey[]=[
  [1,'smile',.986,.266],[11,'smile',.939,.17],[21,'question',.66,.119],[35,'alarm',.83,.431],
  [51,'question',.686,.294],[83,'worry',.474,.138],[107,'question',.556,.291],[128,'hush',.672,.058],
  [172,'worry',.334,.063],[194,'question',.698,.214],[213,'smile',.596,.162],[227,'hush',.368,.063],
  [248,'worry',.447,.123],[268,'smile',.66,.208],[284,'wry',.67,.065],[308,'question',.581,.173],
  [345,'smile',.731,.212],[374,'hush',.774,.015],[402,'question',.712,.207],[418,'alarm',.802,.498],
  [437,'worry',.924,.297],[462,'hush',.437,.241],[534,'alarm',.848,.521],[568,'worry',.811,.286],
  [605,'worry',.957,.372],[626,'alarm',.921,.487],[636,'hush',.409,.041],[647,'smile',.652,.231],
  [678,'smile',1,.457],[717,'wry',.874,.209],[741,'smile',.93,.267],[775,'smile',1,.45],[782,'wry',.72,.08],[797,'question',.68,.147],[814,'alarm',.69,.492],[837,'smile',1,.576]]
const ama:FaceKey[]=[
  [1,'smile',.984,.381],[9,'smile',.968,.218],[20,'question',.901,.27],[41,'question',.729,.102],
  [65,'smile',.603,.225],[94,'hush',.579,.021],[114,'question',.445,.102],[148,'wry',.834,.054],
  [189,'question',.376,.166],[225,'hush',.341,.027],[248,'smile',.488,.134],[273,'smile',.816,.316],
  [301,'hush',.721,.042],[347,'smile',.905,.348],[374,'worry',.692,.057],[397,'question',.681,.158],
  [411,'alarm',.661,.356],[437,'question',.854,.329],[547,'worry',.746,.134],[589,'hush',.874,.069],
  [611,'worry',.83,.292],[622,'alarm',.88,.431],[636,'smile',.987,.34],[673,'smile',.844,.211],
  [704,'wry',.586,.068],[735,'smile',.97,.187],[772,'smile',.918,.339],[790,'smile',.738,.225],[806,'question',.829,.146],[822,'smile',.874,.374],[838,'smile',.951,.438]]
const sena:FaceKey[]=[
  [1,'hush',.804,.012],[113,'hush',.93,.029],[134,'question',.498,.092],[149,'hush',.774,.026],
  [165,'question',.496,.102],[187,'hush',.632,.047],[209,'wry',.532,.023],[232,'hush',.719,.011],
  [249,'hush',.819,.031],[266,'question',.326,.08],[283,'wry',.683,.027],[305,'hush',.699,.026],
  [337,'hush',.752,.097],[365,'question',.741,.166],[380,'worry',.443,.023],[394,'hush',.911,.008],
  [410,'alarm',.549,.174],[425,'question',.895,.211],[454,'hush',.447,.119],[532,'worry',.817,.19],
  [555,'hush',.963,.025],[579,'question',.488,.062],[599,'hush',.612,.079],[611,'worry',.651,.243],
  [622,'alarm',.769,.288],[627,'hush',.636,.071],[640,'question',.552,.12],[657,'wry',.42,.03],
  [674,'smile',.768,.176],[691,'smile',.962,.392],[706,'wry',.834,.053],[719,'smile',.936,.226],
  [742,'question',.519,.116],[768,'smile',.86,.23],[788,'smile',.97,.266],[808,'wry',.948,.135],[827,'question',.561,.162],[842,'smile',.993,.351]]

export function act(t:number,input:Take={}){
  if(!(t>=1&&t<=range.end))throw Error('Use frames 1 to '+range.end)
  const {releaseDelay,arrivalDelay}=takeSchema.parse(input)
  // The three move to the observation deck across a cut. Their final
  // positions are blocked separately, inside the moving carriage.
  const aboard=t>780
  const a=aboard?deck(t,'oru'):pilot(t),b=aboard?deck(t,'sena'):chief(t),m=aboard?deck(t,'ama'):maker(t)
  const h=brass(t,a,b,releaseDelay),{key,load}=h
  const {o,s}=loadPlayers(t,a,b,h),mover=amaArms(t,m)
  const pads=roost(b,s)
  const pip=bird(t,pads,arrivalDelay)
  const visitor=add(pip.eye,[0,.033,0])
  const jewel=h.at([-.285,0,.077])
  const crown=add(gate,[0,3.019,0]),c=at(t)
  const outside:V=[-10,11.733,21]
  function face(p:Body,keys:FaceKey[],target:V,brow:number,drop:number,eyeTravel:number,lead:'left'|'right'):Beat{
    return {time:t,keys,lead,focus:p.place.local(target),blink:brow,drop,eyeTravel}
  }
  function look(p:Body,keys:FaceKey[]){
    const main=p.who==='oru',friend=main?m:a
    const dark=main?blink(t,22,59,109,169,215,260,288,331,391,422,478,554,613,634,698,742,797,832)
      :blink(t,16,51,95,133,183,234,278,334,376,417,495,561,622,669,722,804,838)
    const light=mix(opening[main?'oru':'ama'].place.world(opening[main?'oru':'ama'].face.focus),friend.eye,ease(t,1,11))
    const target=mix(light,b.eye,ease(t,main?17:11,main?24:20))
    const key=mix(target,jewel,(main?ease(t,198,207):ease(t,211,218))*(1-ease(t,main?248:259,main?258:271)))
    const question=mix(key,jewel,ease(t,296,308)*(1-ease(t,343,356)))
    const listen=mix(question,friend.eye,ease(t,main?383:376,main?390:388)*(1-ease(t,398,409)))
    const rescue=mix(listen,visitor,ease(t,main?408:403,main?416:411))
    const final=aboard?mix(visitor,outside,ease(t,main?784:792,main?796:805)):mix(rescue,crown,ease(t,724,744))
    const gaze=.064+.116*ease(t,6,29)-.039*ease(t,631,691)
    const before=opening[main?'oru':'ama'].face.drop!
    const d=(1-ease(t,1,15))*before+ease(t,1,15)*(4.21*Math.sin(t*.231)+12*pulse(t,54,24,18)+8*pulse(t,425,20,15))
    return face(p,keys,final,dark,d,gaze,main?'right':'left')
  }
  // She first looks at the gate and only then at the proffered key.
  // Her eyes find the missing passenger five frames ahead of her head.
  const eyeTime=t+captain.motion.gazeLead
  const chiefLook=mix(mix(gate,a.eye,ease(eyeTime,136,150)),jewel,ease(eyeTime,204,220)-ease(eyeTime,256,274))
  const raising=mix(chiefLook,jewel,ease(eyeTime,286,299))
  const signal=mix(raising,crown,ease(eyeTime,306,322))
  const hush=mix(signal,visitor,ease(eyeTime,388,401))
  const final=aboard?mix(visitor,outside,ease(t,797,811)):mix(hush,crown,ease(eyeTime,714,731))
  const drop=c([1,0],[120,3],[139,-3],[156,7],[173,-8],[193,7],[213,-5],[229,3],[247,-4],[264,4],[280,-2],
    [311,8],[328,-5],[379,3],[404,-11],[421,4],[429,-1],[541,-5],[558,7],[580,-6],[609,4],[625,10],[638,-7],[652,5],[698,-6],[711,5],[742,-8],[763,2])
  const focus=face(b,sena,final,blink(t,141,190,225,265,305,363,394,478,551,580,624+arrivalDelay,657,685,725,812),drop,.174,'left')
  const captainPlayer=cast(b,s,focus)
  const u=ease(t,landed+arrivalDelay,landed+2+arrivalDelay)
  const passenger={load:u,pads,torque:mul(cross(sub(pip.here,b.place.world(s.right.seat.wrist)),Y),u)}
  const oruPlayer=cast(a,o,look(a,oru)),amaPlayer=cast(m,mover,look(m,ama))
  return {t,oru:oruPlayer,sena:captainPlayer,ama:amaPlayer,load,key,jewel,pip,passenger,
    touch:t<=16?opening.touch:undefined,holder:t<h.x.transfer?'oru' as const:'sena' as const}
}
export type Frame=ReturnType<typeof act>
