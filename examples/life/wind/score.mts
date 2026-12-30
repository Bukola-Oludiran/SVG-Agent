/** The First Tick. One performance for every angle and pass. */
import {type V,add,rotate,turn,clamp,X,Y,Z} from '../../../src/construction/space.ts'
import {type Aim,type LifeInput} from '../../../src/construction/life/model.ts'
import {windSupport,between,attached,windingPose} from '../../../src/construction/winding/grip.ts'
import {type Marks,cue} from '../../../src/construction/winding/timing.ts'
import {wield} from '../../../src/construction/winding/reach.ts'
import {supportCues} from '../../../src/construction/winding/balance.ts'
import {type Step,fitStance,footAt} from '../../../src/construction/winding/step.ts'
import {fitSocket,dock,makeSpring,ease} from '../../../src/construction/winding/spring.ts'
import {plantedPalm,spreadHand} from '../../../src/construction/winding/brace.ts'
import {apply,change,spin,axes} from '../../../src/construction/handoff/geometry.ts'
import {receivingPose} from '../../../src/construction/handoff/grip.ts'
import {shot} from '../poses.mts'

export const rate=30,frames=540
export const cues={touch:25,take:36,offSeat:55,stand:82,step:109,release:115,ready:143,
  brace:179,aligned:197,insert:205,engage:223,unlock:353,unseat:378,remove:399,six:383}
export const springs=makeSpring({
  rate,approach:cues.insert,engage:cues.engage,withdraw:cues.unseat,clear:cues.remove,
  arc:90,pitch:15,depth:.278,unlock:cues.unlock,
  strokes:[{start:232,stop:260,back:277},{start:283,stop:305,back:320},{start:327,stop:353,back:371}]
})
const forward=turn(Z,Y,43),across=turn(X,Y,43)
const floor:V=[-1.255,0,.025]
export const stool=add(floor,forward,-1.42)
const print=(x:number,z:number,yaw:number)=>({under:add(add(floor,across,x),forward,z),yaw})
export const steps:Record<'left'|'right',Step>={
  left:{start:print(.527,-.094,56),stop:{under:[.249,0,-.319],yaw:87},
    lift:86,leave:92,land:cues.step,settle:115,rise:.221,push:19,strike:12,sideways:.098},
  right:{start:print(-.495,-.186,43),stop:{under:[-.499,0,.459],yaw:64},
    lift:113,leave:123,land:137,settle:142,rise:.196,push:26,strike:8,sideways:-.084}
}
export const perch:V=[1.665,4.81,-.748]
const axis=turn(X,Y,34.5)
export const socket={face:[3.061,5.524,.112] as V,axis,up:turn(Y,axis,-29)}
export const beat=(t:number)=> (...marks:Marks)=>cue(t,...marks)
function body(t:number,effort=1){
  const k=beat(t),{resistance,angle,depth}=springs.state(t)
  const r=clamp(resistance*effort)
  const u=angle/90
  const z=k([1,-1.34],[14,-1.399],[29,-1.32],[36,-1.36],[49,-1.078],[55,-.823],[65,-.439],[77,-.127],[85,-.082],[94,-.04])
  const x=k([1,.02],[16,-.04],[32,-.012],[47,.061],[58,.005],[74,-.146],[84,-.307],[94,-.569])
  const y=k([1,2.18],[26,2.18],[45,2.164],[52,2.18],[58,2.321],[66,2.92],[73,3.505],[81,3.786],
    [88,3.642],[96,3.716],[110,3.524],[122,3.754],[136,3.641],[149,3.755],[165,3.694],[180,3.732],
    [200,3.695],[225,3.74],[331,3.711],[379,3.705],[405,3.676],[430,3.769],[458,3.725],[480,3.746],[503,3.714],[526,3.752],[540,3.747])
  const shift=add(add(floor,across,x),forward,z)
  const base:V=[
    k([85,-1.54],[93,-1.696],[98,-1.506],[110,-.646],[119,-.094],[126,.057],[138,.03],
      [146,-.039],[163,.058],[177,.121],[191,.067],[205,.069],[386,.132],[406,.113],[436,-.119],[473,-.093],[503,-.053],[527,-.124],[540,-.117]),
    y-.043*r+.016*u,
    k([85,.197],[94,.429],[100,.383],[111,.033],[122,-.303],[127,-.31],[133,-.257],[142,.016],[147,.037],[178,-.054],
      [198,.067],[224,.108],[360,.096],[392,.061],[437,.005],[478,.053],[499,.043],[528,.08],[540,.071])+.049*r
  ]
  const follow=ease(t,77,87)
  for(const i of [0,2])base[i]=shift[i]!+(base[i]!-shift[i]!)*follow
  base[0]+=.62*depth+.048*r
  const yaw=k([1,35],[29,38],[54,43],[80,41],[92,55],[107,74],[117,80],[133,68],[151,75],
    [176,82],[207,77],[380,77],[420,72],[475,74],[521,71],[540,72])+r*2
  const lean=k([1,-2],[19,0],[34,-3],[48,8],[55,14],[61,17],[76,4],[83,-2],[94,3],[112,6],
    [124,3],[138,5],[148,2],[175,5],[195,3],[222,6],[405,6],[436,-1],[480,0],[503,2],[525,-1],[540,0])
  const roll=k([1,0],[44,-2],[72,2],[90,-4],[107,-3],[120,4],[133,1],[147,-1],[177,2],[211,0],[372,0],[410,-2],[477,0])
  const turn=k([1,-53],[16,-42],[28,-24],[44,-12],[60,-6],[79,3],[95,12],[110,-4],[127,-7],[149,-3],
    [178,-12],[191,-8],[204,-3],[228,7],[379,6],[405,-3],[432,-7],[480,-10],[508,-7],[532,-12],[540,-11])+u*3.6
  const fold=k([1,4],[17,-2],[30,0],[39,3],[52,23],[58,22],[67,18],[81,0],[86,-2],[98,4],[110,6],[125,2],
    [137,5],[149,-1],[166,3],[179,4],[196,7],[206,6],[225,2],[378,2],[402,2],[435,-2],[480,1],[500,3],[526,-2],[540,-1])+r*3.5
  const rock=k([1,1],[24,3],[40,-2],[67,2],[90,5],[113,-5],[126,-3],[149,2],[169,-1],[180,-3],
    [201,1],[234,2],[380,1],[413,-2],[441,-5],[480,-1],[524,-3],[540,-2])-u*4
  const look=k([1,-9],[13,2],[23,10],[28,14],[42,35],[53,24],[70,13],[83,19],[105,6],[121,18],[133,17],
    [155,-11],[173,-10],[182,-9],[205,-21],[225,-29],[283,-31],[342,-31],[355,-28],[368,-15],[382,-14],[411,-5],[440,-8],[478,-2],[501,-6],[528,-2],[540,-4])
  const tilt=k([1,17],[13,21],[26,13],[34,5],[42,0],[52,-10],[61,-21],[77,-4],[86,-5],[106,-6],
    [121,0],[140,4],[154,14],[177,13],[190,10],[206,11],[223,10],[327,11],[353,14],
    [364,7],[379,-6],[394,-9],[407,-1],[421,-6],[440,-8],[460,-6],[480,-9],[502,2],[520,-12],[540,-7])
  const tip=k([1,-5],[15,2],[29,3],[44,-5],[59,-3],[76,2],[87,5],[102,1],[120,-5],[145,4],
    [175,4],[192,-2],[209,-4],[230,-5],[351,-4],[370,6],[398,10],[415,-2],[438,-5],[480,2],[507,4],[527,-6],[540,-3])+u*4
  const pelvis:V=[yaw,lean,roll],ribs:V=[turn,fold,rock],neck:V=[look,tilt,tip]
  const feet={left:footAt(steps.left,t),right:footAt(steps.right,t)}
  return {root:base,pelvis,ribs,neck,feet,spread:k([1,7],[58,6],[77,2],[134,2],[177,4])}
}

function expression(t:number,effort=1){
  const k=beat(t),q=springs.state(t)
  const blink=Math.max(...[27,57,87,137,187,225,316,362,409,454,500].map(c=>k([c-4,0],[c,1],[c+1,1],[c+5,0])))
  const mouth=k([1,.185],[18,.045],[29,.026],[44,.184],[58,.03],[80,.101],[95,.034],[121,.06],
    [143,.122],[159,.04],[196,.078],[220,.015],[327,.031],[348,.115],[354,.028],[367,.288],
    [379,.123],[393,.25],[412,.073],[427,.143],[441,.44],[454,.167],[480,.218],[501,.054],[521,.302],[540,.197])
  const strength=k([1,.86],[15,.51],[26,0],[36,.61],[53,.44],[63,.275],[81,.48],[119,.38],
    [144,.12],[151,0],[162,.41],[190,.68],[222,.548],[354,.683],[361,0],[370,.783],[391,.377],
    [407,0],[429,.92],[463,.67],[479,.841],[497,.622],[527,.931],[540,.83])
  const expression:Aim['expression']=t<26?'happy':t<151?'listen':t<361?'focus':t<407?'alert':'happy'
  const gaze:[number,number]=[
    k([1,-.15],[14,.28],[26,.21],[33,.59],[53,.51],[83,.372],[95,.24],[106,.385],[139,.3],[151,.27],
    [175,.198],[189,.415],[211,.412],[262,.468],[293,.413],[345,.451],[350,.45],[380,.37],[402,.32],
    [406,.092],[419,.512],[464,.33],[480,.42],[504,.482],[540,.357]),
    k([1,-.51],[28,-.617],[33,.052],[44,.024],[53,-.21],[86,-.082],[131,-.287],[147,-.524],[184,-.6],[190,-.321],
      [211,-.374],[321,-.45],[350,-.431],[356,.14],[369,.28],[382,.18],[398,.27],[406,-.18],[419,.424],[472,.18],[480,.307],[501,.13],[513,.322],[540,.273])]
  return {mouth,strength:clamp(strength+(expression==='focus'?.164*clamp(q.resistance*effort):0)),expression,gaze,blink}
}
function onChest(job:LifeInput,stance:ReturnType<typeof body>,p:V){
  const {pelvis,ribs}=stance
  const frame=change(spin(ribs),v=>rotate(v,pelvis))
  return {center:add(job.pose.points.waist!,apply(frame,add(p,[0,-.662,.147]))),frame}
}
function placed(t:number,job:LifeInput,b:ReturnType<typeof body>){
  const k=beat(t),drive=springs.state(t)
  const lateral=k([1,.074],[14,.237],[29,.321],[45,.282],[61,.327],[75,.29],[90,.241],[106,.278],[119,.269],
    [131,.156],[142,.099],[162,.011],[187,-.171],[406,-.31],[431,-.162],[469,-.136],[512,-.199],[540,-.18])
  const h=k([1,1.895],[16,1.698],[31,1.735],[41,1.652],[56,1.723],[70,1.661],[83,1.851],[91,1.656],[100,1.729],
    [112,1.663],[123,1.743],[137,1.809],[147,1.894],[167,1.811],[185,1.762],[400,1.604],[419,1.662],[441,1.631],[462,1.727],[480,1.678],[508,1.807],[526,1.909],[540,1.882])
  const front=k([1,1.487],[17,1.317],[28,1.237],[44,1.271],[60,1.226],[74,1.251],[90,1.193],[112,1.114],
    [124,1.244],[142,1.501],[164,1.811],[192,2.023],[391,1.665],[425,1.52],[457,1.448],[480,1.456],[518,1.243],[540,1.27])
  const {center,frame}=onChest(job,b,[lateral,h,front])
  const yaw=k([1,14],[17,-3],[30,-5],[63,-3],[85,-6],[119,-5],[141,-25],[166,-34],[192,-47],
    [394,-43],[427,-31],[461,-23],[480,-28],[517,-36],[540,-33])
  const pitch=k([1,-16],[29,-15],[62,-16],[90,-17],[118,-12],[151,-21],[180,-22],[193,-29],
    [405,-27],[440,-41],[480,-29],[506,-21],[535,-26])
  const roll=k([1,-36],[13,-27],[28,-14],[57,-13],[84,-18],[116,-14],[134,-7],[154,-2],[174,-2],[193,10],
    [397,7],[415,-4],[438,-9],[466,1],[480,-3],[503,6],[524,9],[540,4])
  const basis=change(spin([yaw,pitch,roll]),v=>apply(frame,v))
  const gap=k([151,-.627],[169,-.593],[185,-.386],[193,-.307],[197,-.316],[205,0],[399,0],[408,-.286],[438,-.428])
  const on=dock(socket,drive.depth+gap,drive.angle)
  const s=ease(t,148,cues.aligned)-ease(t,399,437)
  const fixed=between({wrist:center,basis},{wrist:on.center,basis:on.basis},s)
  return {center:fixed.wrist,basis:fixed.basis}
}
function handling(t:number,job:LifeInput,b:ReturnType<typeof body>,strength=1){
  const k=beat(t),drive=springs.state(t),prop=placed(t,job,b)
  drive.resistance=clamp(drive.resistance*strength)
  const {bearing,resistance}=drive
  const open=k([1,.94],[9,1],[17,.731],[25,0])
  const share=k([25,0],[31,.41],[36,.683],[44,.641],[58,.76],[80,.608],[97,.722],[104,1])
  const cradle=k([104,1],[110,.436],[115,0])
  const grab=attached(windingPose(),prop)
  const ready=onChest(job,b,[-1.24,1.397,.938])
  const start={wrist:ready.center,basis:change(axes(65,-8,214),v=>apply(ready.frame,v))}
  const near={...grab,wrist:add(grab.wrist,prop.basis.x,-.31)}
  const right=t<23?(t<15?between(start,near,ease(t,1,15)):between(near,grab,ease(t,15,23))):undefined
  if(right&&t<15)right.wrist=add(right.wrist,ready.frame.x,-.211*Math.sin(Math.PI*ease(t,1,15)))
  let left
  const pad=plantedPalm(perch),free=receivingPose(0)
  if(t>115&&t<cues.brace){
    const held=attached(free,prop)
    const d=ease(t,115,126)
    held.wrist=add(held.wrist,apply(prop.basis,[.055*d,-.394*d,-.135*d]))
    const mid=onChest(job,b,[1.023,1.275,.947])
    const up={wrist:mid.center,basis:axes(16,11,99)}
    const loose=between(held,up,ease(t,121,145))
    const away=between(loose,pad,ease(t,145,179))
    const clearance=ease(t,117,131)-ease(t,141,159)
    away.wrist[0]-=.208*clearance
    away.wrist[2]-=.237*clearance
    away.wrist[1]+=.279*clearance+.224*Math.sin(Math.PI*ease(t,145,179))
    left={...away,spec:spreadHand(free,pad.spec,ease(t,123,167))}
  }else if(t>=cues.brace)left=pad
  const brace=t>=cues.brace?{height:perch[1],load:clamp(k([179,.053],[195,.306],[212,.33],[395,.298],[439,.107],[480,.096],[501,.157],[531,.077])+.594*resistance)}:undefined
  const grip=windSupport({...prop,share,bearing,resistance,open,cradle,left,right,brace})
  return {prop,grip,drive,brace,fit:fitSocket(prop,socket,drive.angle)}
}
export type ActingEdit={
  resistance?:number,ribs?:V,neck?:V,stance?:V,
  face?:Partial<Pick<Aim,'expression'|'strength'|'gaze'|'mouth'|'blink'>>
}
/** Apply direction before solving the legs, contacts, shoulders and
 * elbows. An edit cannot move a foot or a planted finger by accident. */
export function act(t:number,view:Partial<Aim>={},edit:ActingEdit={}){
  const effort=edit.resistance??1
  if(!(effort>=0&&effort<=1.1))throw Error('Choose a resistance from 0 to 1.1')
  const b=body(t,effort)
  if(edit.stance)b.root=add(b.root,edit.stance)
  if(edit.ribs)b.ribs=add(b.ribs,edit.ribs)
  if(edit.neck)b.neck=add(b.neck,edit.neck)
  const job=shot('ama',22,0,{azimuth:0,elevation:4,pass:'color',quality:'detailed',stroke:.87,
    scarf:'none',seat:'none',prop:'none',...expression(t,effort),...edit.face,...view})
  const stance=fitStance(job,b)
  const intent=handling(t,stance.job,b,edit.resistance)
  const pose=wield(stance.job,intent.grip)
  const k=beat(t),support=supportCues(pose,b.feet,stool,
    k([1,.827],[29,.792],[41,.691],[51,.225],[55,0]),
    k([1,.56],[39,.526],[55,.508],[69,.393],[81,.234],[89,0],[109,0],[114,.37],[119,.814],
      [123,1],[137,1],[142,.724],[150,.527],[191,.585],[402,.57],[432,.49],[480,.55],[501,.62],[527,.491],[540,.508]),
    [k([1,.273],[47,.11],[54,.034],[67,.392],[80,.21],[86,1],[109,0],[115,.048],[123,.134],
       [132,.248],[141,.23],[175,.31],[235,.428],[382,.372],[420,.257]),
     k([1,.297],[45,.114],[53,.09],[68,.538],[80,.421],[93,.538],[102,.829],[113,1],[137,0],
       [144,.346],[186,.341],[205,.41],[239,.524],[418,.314],[460,.342])],
    intent.brace?{center:add(perch,X,.43),weight:intent.brace.load*.107}:undefined)
  const flutter=clamp((body(t-4,effort).pelvis[0]-b.pelvis[0])/18+(body(t-5,effort).root[1]-b.root[1])*.68,-1,1)
  return {...pose,body:b,stance,...intent,t,support,flutter}
}
export type Acting=ReturnType<typeof act>
