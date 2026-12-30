/** The Last Key. One clock. Frames 1 .. 240 inclusive. */
import {type V,sub,mix,clamp,mul,turn as rotate,cross,norm,rad,dot,O} from '../../../src/construction/space.ts'
import {type Hold,support} from '../../../src/construction/handoff/load.ts'
import {held} from '../../../src/construction/handoff/grip.ts'
import {basisAngles} from '../../../src/construction/life/neck-turn.ts'
import {change,unit,reverse,spin} from '../../../src/construction/handoff/geometry.ts'
import {connectArm} from '../../../src/construction/handoff/reach.ts'
import {shot,type Actor} from '../poses.mts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import type {Aim} from '../../../src/construction/life/model.ts'
export const frames=240,rate=30
export const events={touch:82,clasp:111,load:126,look:138,nod:151,take:170,free:188,keep:226}
export type Keys=[number,number][]
export function key(t:number,points:Keys){
  const last=points.at(-1)!,first=points[0]!
  if(t<=first[0])return first[1]
  if(t>=last[0])return last[1]
  const i=points.findIndex(p=>p[0]>t)-1
  function tangent(j:number){
    if(j<1||j>=points.length-1)return 0
    const [a,x]=points[j-1]!,[b,y]=points[j]!,[c,z]=points[j+1]!
    const u=(y-x)/(b-a),v=(z-y)/(c-b)
    return u*v>0?2*u*v/(u+v):0
  }
  const [a,x]=points[i]!,[b,y]=points[i+1]!
  const u=(t-a)/(b-a),v=1-u
  return x+(y-x)*u*u*(1+2*v)+(b-a)*(u*v*v*tangent(i)-v*u*u*tangent(i+1))
}
import {weightTrack} from '../../../src/construction/handoff/compliance.ts'
export function intent(t:number){
  const k=(...p:Keys)=>key(t,p)
  const share=k([111,0],[119,.19],[128,.44],[136,.27],[150,.27],[160,.58],[170,1])
  const closure=k([82,0],[91,.32],[102,.741],[111,1])
  const release=k([170,0],[177,.56],[188,1])
  const x=k([1,-.558],[14,-.628],[29,-.427],[55,-.049],[72,.071],[87,.052],[114,.055],
    [127,.136],[137,.065],[152,.074],[170,.124],[181,.168],[213,.663],[228,.636],[240,.647])
  const y=k([1,1.906],[14,1.813],[32,2.07],[55,2.248],[75,2.146],[82,2.105],[88,2.074],
    [98,2.104],[111,2.094],[125,2.043],[134,2.082],[151,2.073],[165,2.123],[174,2.035],
    [185,2.121],[200,2.181],[222,2.407],[233,2.377],[240,2.386])
  const z=k([1,1.275],[14,1.359],[32,1.649],[76,1.911],[109,1.914],[127,1.882],[154,1.93],[176,1.949],[210,1.645],[240,1.619])
  const turn:V=[k([1,23],[25,16],[57,11],[86,4],[110,2],[150,-3],[173,-1],[213,-12],[240,-10]),
    k([1,-6],[31,2],[48,3],[83,-14],[112,-15],[125,-13],[151,-18],[176,-15],[213,-14],[240,-16]),
    k([1,-39],[16,-47],[43,-26],[58,-20],[82,-27],[112,-24],[126,-21],[139,-29],[151,-26],
      [166,-29],[177,-32],[207,-39],[226,-40],[240,-39])]
  return {turn,center:[x,y+.054,z] as V,share,closure,release}
}
export const response=weightTrack(intent,{fps:rate,count:frames})
export function gesture(t:number):Hold{
  const k=(...p:Keys)=>key(t,p)
  const {turn,center,share,closure,release}=response(t)
  // Arrive from below. Leave the key without jumping to a new pivot.
  const b=spin(turn)
  const world=(v:V)=>reverse(b,v)
  const approach=k([1,1],[27,1],[45,.86],[64,.41],[73,.14],[82,0])
  const leave=k([170,0],[178,.045],[190,.385],[208,.85],[226,1])
  function free(actor:Actor,part:number,drift:V,rest:V,axis:V,twist:number){
    const s=held(actor)
    const offset=mix(drift,sub(world(sub(rest,center)),s.wrist),part)
    if(part===0)return {offset,spin:O}
    const a=s.basis.y,target=world(norm(axis)),n=cross(a,target)
    const angle=Math.acos(clamp(dot(a,target),-1,1))*part/rad
    const v=change(unit,p=>rotate(rotate(p,n,angle),rotate(a,n,angle),twist*part))
    return {offset,spin:basisAngles(v)}
  }
  const take=free('ama',approach,mul([.191,-.644,-.224],approach**.67),
    [k([1,1.414],[33,1.441],[51,1.178],[65,.869],[80,.83]),k([1,1.502],[24,1.432],[43,1.481],[58,1.513],[72,1.48]),1.53],
    [-.894,k([1,.365],[27,.293],[64,.395]),.477],-21)
  const give=free('oru',leave,mul([-.335,-.041,.006],release),
    [k([172,-1.36],[212,-1.615],[232,-1.545]),k([172,2.192],[185,2.266],[219,1.65],[240,1.609]),1.421],
    [.73,k([175,.72],[211,.188],[240,.319]),.284],37)
  return {center,turn,share,closure,release,relax:k([1,.82],[24,.97],[39,.451],[49,0]),giveOffset:give.offset,takeOffset:take.offset,
    takeTurn:take.spin,giveTurn:give.spin}
}
export function direction(actor:Actor,t:number,quality:Aim['quality']='detailed',pass:Aim['pass']='color'){
  const A=actor==='ama',sign=A?-1:1
  const k=(...p:Keys)=>key(t,p)
  const lift=A?k([1,-.286],[27,-.322],[66,-.039],[86,-.096],[111,-.054],[145,-.056],[170,-.085],[213,.014],[237,0])
    :k([1,0],[14,-.034],[38,.025],[74,-.038],[128,-.058],[164,-.043],[190,.005],[220,-.006])
  const step=A?k([1,1.619],[35,1.665],[69,1.417],[97,1.372],[128,1.429],[155,1.379],[172,1.37],[218,1.58],[240,1.576])
    :k([1,-1.53],[15,-1.6],[62,-1.42],[80,-1.39],[123,-1.36],[142,-1.394],[169,-1.377],[211,-1.596],[239,-1.599])
  const yaw=A?k([1,42],[45,48],[81,58],[113,56],[145,51],[173,56],[225,38],[240,40]):
    k([1,36],[14,30],[42,50],[65,56],[116,55],[139,53],[165,54],[193,45],[226,39])
  const lean=A?k([1,1],[37,7],[81,4],[124,4],[152,6],[176,4],[213,1],[240,2]):
    k([1,2],[18,0],[49,4],[83,6],[127,8],[155,5],[169,4],[194,-1],[227,1])
  const pitch=A?k([1,11],[30,9],[48,15],[74,22],[98,20],[126,22],[139,3],[145,1],[152,14],[160,1],[171,9],[182,17],[212,19],[230,18],[240,16]):
    k([1,22],[12,23],[29,12],[41,4],[55,10],[87,18],[113,17],[125,19],[137,3],[158,5],[173,9],[187,14],[215,5],[240,7])
  const look=A?k([1,19],[41,3],[67,-7],[111,-5],[126,-4],[139,12],[160,11],[184,-6],[218,-3],[240,1]):
    k([1,-7],[20,5],[38,11],[51,5],[79,-6],[110,-6],[125,-2],[137,13],[158,9],[187,-2],[211,21],[240,22])
  const tilt=A?k([1,6],[61,-4],[109,-3],[138,3],[150,0],[187,-2],[218,5],[240,4]):
    k([1,-3],[37,2],[75,-5],[133,-4],[153,-8],[193,0],[222,-5])
  const focus=A?k([1,.614],[18,.14],[63,.047],[94,.056],[123,.135],[131,.796],[163,.82],[167,.09],[208,.21],[235,.312]):
    k([1,.07],[17,.1],[21,.82],[48,.712],[55,.031],[112,.08],[121,.23],[127,.81],[162,.78],[168,.09],[192,.17],[201,.8])
  const down=A?k([1,-.01],[13,-.07],[17,-.65],[122,-.63],[129,.05],[162,.04],[168,-.66],[205,-.596],[230,-.582]):
    k([1,-.61],[17,-.59],[22,-.04],[46,-.12],[55,-.67],[120,-.66],[126,.034],[160,.033],[168,-.61],[192,-.58],[202,.023])
  const expression=A?(t<96?'listen':'happy'):(t<167?'pensive':'happy')
  const strength=A?k([1,.416],[43,.56],[76,.18],[96,0],[122,.146],[141,.78],[155,.85],[180,.49],[223,.92],[240,.831]):
    k([1,.59],[35,.33],[53,.157],[89,.31],[126,.652],[146,.249],[167,0],[180,.215],[199,.569],[220,.998],[240,.91])
  const mouth=A?k([1,.07],[48,.04],[93,.125],[133,.038],[146,.197],[153,.19],[196,.073],[224,.276],[240,.197]):
    k([1,.049],[24,.13],[46,.18],[74,.06],[120,.038],[128,.203],[146,.07],[172,.035],[192,.18],[214,.327],[233,.166])
  const blink=Math.max(...(A?[32,132,152,215]:[23,61,131,178,202]).map(c=>k([c-3,0],[c,1],[c+1,1],[c+5,0])))
  const job=shot(actor,22,0,{azimuth:0,elevation:5.6,pass,quality,expression,strength,mouth,blink,
    gaze:[sign*(.534*focus-(A?.016:0)),down*.882],stroke:.89,seat:'none',scarf:'none',prop:'none'})
  job.pose=editLifePose(job.pose,[{part:'body',turn:[sign*(yaw-4),0,0],by:[step-sign*(A?.133:.104),lift+.051,0]},
    {part:'chest',turn:[0,lean*.39,-sign*lean]},{part:'neck',turn:[sign*(look-clamp((yaw-28)*.42,0,11.5)-(A?3:0)),pitch*.936,sign*tilt]}])
  return job
}
export function sceneAt(t:number,quality:Aim['quality']='detailed',pass:Aim['pass']='color'){
  const cue=gesture(t),model=support(cue)
  const oru=connectArm(direction('oru',t,quality,pass),model.give)
  const ama=connectArm(direction('ama',t,quality,pass),model.take)
  return {t,cue,model,oru,ama}
}
export type Scene=ReturnType<typeof sceneAt>
