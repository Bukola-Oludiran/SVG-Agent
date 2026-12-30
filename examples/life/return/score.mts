/** One continuous action. Delay a release or recast both roles in data.
 * The camera reads the result and cannot modify a foot or a finger. */
import {z} from 'zod'
import {type V,mix,norm,add,perpendicular,cross,turn,mul} from '../../../src/construction/space.ts'
import {type Exchange,exchange,approach,carry,follow,gesture,onStage,perform,pointAt,relax,within}
  from '../../../src/construction/performance/actions.ts'
import {spin} from '../../../src/construction/handoff/geometry.ts'
import {meet,localHand} from '../../../src/construction/performance/touch.ts'
import {type Arc,swingHand} from '../../../src/construction/travel/runner.ts'
import {cue,type Marks} from '../../../src/construction/winding/timing.ts'
import {type FaceKey,type Beat,reaction} from '../../../src/construction/response/acting.ts'
import {blocking,type Body,ease,pulse} from './blocking.mts'

export const takeSchema=z.object({carrier:z.enum(['oru','ama']).default('oru'),delay:z.number().int().min(0).max(6).default(0)}).strict()
export type Take=z.input<typeof takeSchema>
export const range={start:1,end:240,fps:30}
export function recipe(input:Take={}):Exchange{
  const {carrier,delay}=takeSchema.parse(input)
  return {prop:'clock-key',give:{actor:carrier==='oru'?'ama':'oru',grip:'shaft'},take:{actor:carrier,grip:'bow'},
    meet:18,close:29,transfer:40,release:52+delay,clear:63+delay}
}
function offer(time:number){
  const c=(...p:Marks)=>cue(time,...p)
  return {center:[c([1,.294],[18,.058],[32,.019],[44,.055],[52,-.011],[60,-.139]),
    c([1,5.332],[13,5.425],[21,5.37],[36,5.235],[46,5.321],[52,5.273],[60,5.345]),
    c([1,1.494],[17,1.47],[34,1.505],[52,1.474],[60,1.493])] as V,
    basis:spin([c([1,-15],[15,-20],[36,-21],[52,-18],[63,-24]),c([1,-11],[17,-4],[37,-9],[52,-7]),
      c([1,-2],[18,-10],[39,-13],[49,-9],[57,-14])])}
}
function travel(t:number,lead:Body){
  const c=(...p:Marks)=>cue(t,...p)
  const wing=c([55,0],[75,.15],[93,.75],[107,-.5],[119,1],[136,-.72],[151,.41],[165,-.6],[179,.28],[201,-.15],[220,.13],[240,-.1])
  const lift=c([61,.73],[77,.55],[93,.813],[104,.617],[116,.748],[124,.39],[136,.67],[153,.928],[173,.592],[185,.711],[204,.416],[240,.453])
  const offset:V=[c([71,-.057],[101,-.221],[122,-.06],[144,-.119],[171,-.215],[194,-.301],[213,-.615],[240,-.554]),
    lift,1.363+.108*wing+c([88,0],[113,.057],[127,.376],[141,.038],[171,.137],[210,-.032])]
  const angles:V=[-45+wing*6+c([100,0],[122,8],[151,-10],[178,0],[214,-9]),-20+wing*5,-7+wing*11+c([161,0],[204,-11],[230,-8])]
  return carry(lead.stance.job,offset,angles)
}
/** [frame, shoulder swing, elbow flexion, upper and lower lateral
 * direction, roll of the palm, finger closure]. Positive roll on a
 * running arm gives way to supination as the hand opens. */
type Gesture=[number,number,number,number,number,number,number]
function motion(t:number,keys:Gesture[],b:Body):Arc{
  const read=(i:number)=>cue(t,...keys.map(row=>[row[0],row[i]!] as [number,number]))
  const free=b.who==='ama'
  return {swing:read(1),bend:read(2),out:read(3)+(free?.085+.105*(1-ease(read(2),34,58)):.081*(1-ease(read(2),38,60))),inward:read(4)+(b.lead&&free?.241*ease(t,187,214):0)+(free&&!b.lead?-.127*ease(t,211,232):0),twist:read(5),curl:read(6)}
}
const invite:Gesture[]=[
  [1,-13,27,.18,.066,8,.39],[16,-12,20,.17,.061,5,.26],[34,-18,32,.181,.042,16,.4],
  [54,-9,24,.215,.04,6,.44],[71,-29,39,.441,.098,7,.71],[87,-41,81,.31,.04,12,.81],
  [102,39,78,.21,-.41,25,.89],[115,-46,71,.312,.153,15,.88],[125,-15,42,.795,.64,13,.111],
  [139,27,49,.504,.087,-14,.138],[157,12,32,.371,.127,-4,.34],[175,-17,26,.232,.049,5,.401],
  [187,-24,41,.197,.016,9,.46],[196,-5,66,.231,-.08,-20,.66],
  [206,24,55,.15,.028,-59,.252],[214,46,38,.066,.18,-83,.025],[222,43,41,.08,.171,-78,.042],
  [234,46,39,.068,.167,-81,.076],[240,45,40,.067,.163,-82,.072]]
const answer:Gesture[]=[
  [1,-10,35,.188,.004,13,.42],[21,-15,29,.244,.065,7,.32],[37,-21,38,.256,.055,6,.28],
  [57,-14,27,.272,.044,17,.39],[78,-9,34,.255,.038,12,.321],[99,-15,27,.201,.061,4,.286],
  [113,27,67,.257,-.313,15,.638],[126,-34,62,.336,.117,16,.693],[144,31,78,.278,-.471,19,.615],
  [162,-32,53,.413,.093,21,.376],[183,14,46,.212,-.156,12,.291],[195,-12,28,.221,.087,5,.351],
  [208,-13,35,.198,.056,14,.358],[217,-9,44,.244,.06,11,.502],[228,-8,89,.171,-.102,23,.242],
  [236,-7,111,.113,-.298,43,.104],[240,-5,113,.108,-.288,41,.099]]
const settle:Gesture[]=[
  [49,22,53,.22,-.274,-52,.04],[64,8,48,.249,-.161,-43,.103],[80,-12,21,.265,.086,1,.288],
  [97,-4,29,.225,.038,17,.37],[113,-25,63,.32,.127,19,.517],[126,26,82,.195,-.386,16,.732],
  [144,-26,59,.297,.047,11,.689],[163,35,66,.291,-.36,8,.402],[181,-16,38,.41,.021,12,.257],
  [193,-24,27,.217,.081,4,.283],[208,-11,28,.284,.089,10,.453],[230,-16,21,.266,.053,2,.338],[240,-18,27,.239,.083,-2,.36]]

const runner:FaceKey[]=[
  [1,'question',.62,.121],[20,'hush',.744,.092],[33,'hush',.915,.046],[45,'smile',.78,.161],[54,'wry',.84,.024],
  [71,'smile',.628,.113],[96,'wry',.72,.069],[106,'question',.56,.136],[114,'alarm',.959,.531],
  [128,'worry',.929,.353],[141,'protest',.69,.283],[163,'worry',.493,.109],[181,'hush',.528,.219],
  [193,'hush',.85,.079],[206,'wry',.669,.056],[220,'smile',.777,.155],[235,'smile',1,.342],[240,'smile',.986,.266]]
const giver:FaceKey[]=[
  [1,'smile',.721,.285],[18,'hush',.538,.11],[33,'question',.72,.147],[47,'smile',.864,.245],[65,'smile',.658,.077],
  [83,'question',.75,.137],[105,'worry',.516,.115],[122,'hush',.719,.263],[135,'alarm',.825,.427],
  [155,'worry',.898,.392],[177,'worry',.684,.218],[196,'question',.868,.194],[211,'hush',.797,.148],
  [222,'question',.51,.055],[231,'smile',.753,.144],[238,'smile',.997,.438],[240,'smile',.984,.381]]

function blink(t:number,...times:number[]){return Math.max(...times.map(f=>pulse(t,f,2.22,3.294)))}
/** The held invitation is longer than the reply. Hands settle together
 * after contact. Width, sleeve cut and even the owner of the glove can
 * vary without moving the touch onto a nail or through the other palm. */
function invitation(t:number,a:Body,b:Body){
  const ready=motion(t,invite,a),reply=motion(t,answer,b)
  if(t<=192)return {ready,reply}
  const settle=pulse(t,234,6,11),lift=ease(t,221,228)
  const wrist:V=[-6.837+.037*lift,5.047+.079*lift-.113*settle,-.188+.014*lift]
  const y=norm([1,.03,-.021]),z=perpendicular(y,[0,1,.04]),x=cross(y,z)
  const face=norm(add(add(mul(y,-1),x,.62),z,.43))
  const down=turn(perpendicular(face,mul(z,-1)),face,-34)
  const hand=meet(a.who,{...swingHand(a.who,'left',.047),wrist,basis:{x,y,z}},
    b.who,{...swingHand(b.who,'right',.085),basis:{x:cross(face,down),y:face,z:down}},
    add(z,y,1.27),.5*(1-ease(t,219,230)))
  const sideA=gesture(a.stance.job,'left',ready)
  const sideB=gesture(b.stance.job,'right',reply)
  function bend(side:typeof sideA,h:typeof hand.one,p:Body,from:number,end:number,arc:V){
    const u=ease(t,from,end)
    return {hand:relax(side,localHand(h,p.place),u,arc),pole:side.pole,follow:1-u}
  }
  return {ready:bend(sideA,hand.one,a,192,215,[.103,.035,0]),
    reply:t<=212?reply:bend(sideB,hand.two,b,212,225,[-.084,.217,.094]),touch:t>=230?hand:undefined}
}
export function act(t:number,edit:Take={}){
  if(!Number.isFinite(t)||t<1||t>240)throw Error('Frame must be between 1 and 240')
  const x=recipe(edit),load=exchange(x,t)
  const first=blocking(t,true,load.incoming.actor),last=blocking(t,false,load.outgoing.actor)
  // Move the unclasped palm off the same metal frame. Two independent
  // ease curves can briefly cut the barrel between the printed rows.
  const arrive=offer(t<=52?t:52+3.2*load.away)
  const into=ease(t,x.release+3,75)
  const held=within(arrive,first.place)
  const prop=into===0?held:follow(held,travel(t,first),into,[-.15,.093,.15])
  const key=onStage(prop,first.place),at=pointAt(key)
  const bow=at([-.285,0,.077])
  const count=1-ease(t,1,x.meet)
  const approachHand=count>0?approach(first.who,'bow',prop,[-.715*count,-.027*count*count,.28*count]):undefined
  const {ready,reply,touch}=invitation(t,first,last)
  const a=perform(first.stance.job,{prop,load,other:ready,release:approachHand&&{hand:approachHand}})
  const shaft=within(key,last.place)
  function withdraw(){
    if(t<x.release)return
    const free=gesture(last.stance.job,'left',motion(t,settle,last))
    const back=load.away
    const origin=within(arrive,last.place)
    const left=approach(last.who,'shaft',origin,[.577*back,-.306*back,-.201*back])
    const follow=ease(t,x.release+4,79)
    return {hand:relax(left,free,follow,[.017,-.062,.037]),pole:free.pole,follow}
  }
  const b=perform(last.stance.job,{prop:shaft,load,other:reply,release:withdraw(),avoid:t<79})
  function play(p:Body,mate:Body,actor:typeof a){
    const {lead,place}=p
    const gate:V=[-12.12,7.892,1.66]
    const lookingDown=lead?ease(t,1,9)*(1-ease(t,31,38)):ease(t,1,7)*(1-ease(t,22,30))
    const lookAhead=lead?ease(t,48,57)*(1-ease(t,129,140)):ease(t,108,132)*(1-ease(t,147,167))
    const hand=first.place.world(a.left.seat.wrist)
    const toHand=lead?.51*pulse(t,199,7,14):ease(t,193,202)*(1-ease(t,210,217))
    const target=mix(mix(mix(mate.eye,bow,lookingDown),gate,lookAhead),hand,toHand)
    const focus=place.local(target)
    const face:Beat={time:t,keys:lead?runner:giver,focus,lead:lead?'right':'left',
      blink:lead?blink(t,10,54,103,135,187,229):blink(t,26,66,99,158,193,220),
      eyeTravel:.109+.026*ease(t,3,17)-.045*ease(t,168,214),drop:6+7*Math.sin(.209*t+(lead?0:1))+p.compression*15}
    const portrait=reaction(actor.v,face)
    return {...p,actor,face,target,portrait}
  }
  const lead=play(first,last,a),other=play(last,first,b)
  return {t,x,load,key,at,bow,touch,lead,other,oru:lead.who==='oru'?lead:other,ama:lead.who==='ama'?lead:other}
}
export type Frame=ReturnType<typeof act>
export type Player=Frame['lead']
