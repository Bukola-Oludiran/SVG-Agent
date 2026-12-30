import type {SolidRule} from '../../src/motion/acting/solid.ts'
import {expression,type Expression,oru} from './cast.mts'
import * as K from './keys.mts'
import {type XY,type Key,chart,path,joint,rotate,ramp,smooth,aim,offset,from,times,segment,lerp,approach,range} from '../../src/motion/acting/score.ts'
import {earModel} from '../../src/construction/auricle.ts'
export const shot={width:1920,height:1080,frames:105,fps:24,title:'A Song for Six · Home',background:'#e0aa77'}
export const O=1.442, G=1.456,P=G*1.23
export const glove:XY=[184,-93],noseOn:XY=[-157,-2],eyesAt:XY=[-23,-26],neck:XY=[-56,-175]
export const angles=(a:XY,b:XY)=>Math.atan2(b[1]-a[1],b[0]-a[0])*180/Math.PI
export type Context={frames:number,fps:number,tempo:number,load:number,wing:number,span:number,fall:number,sensitivity:number,dist:number}
export const home:Context={frames:105,fps:24,tempo:1,load:1,wing:1,span:1,fall:1,sensitivity:1,dist:1}
export const neutral=()=>({
  shoulder:K.action,hand:K.perch,flight:K.flight,tail:K.tail,wing:K.wing,nod:K.nod,flutter:K.flutter,
  tilt:K.flare,beak:K.beak,actor:K.plan,handBow:{},headBow:{},flightBow:{},
  turn:0,speed:0,inease:0,cue:0,beat:0,look:0,throat:0,shine:0,grip:0,focus:0,contact:[64,74,82,91] as [number,number,number,number],
  camera:[0,0,1] as [number,number,number],
})
export type Charts=ReturnType<typeof neutral>
export function sampleFace(f:number,c:Charts){
 const {a,b,t}=segment(f,c.actor)
 const q=lerp(t,smooth(t),c.speed)
 const at=(i:number)=>lerp(c.actor[a][i+1],c.actor[b][i+1],q)
 return {...expression,...Object.fromEntries(K.values.map((k,i)=>[k,at(i)]))} as Expression
}
export function pencil(f:number,c=neutral()){
 const n=(k:Key[],eff=c.speed)=>chart(f,k,eff)
 return {f,time:f,cell:f,handCell:f,pipCell:f,headCell:f,
    e:sampleFace(f,c),shoulder:path(f,c.shoulder,c.speed,c.headBow),
    glove:path(f,c.hand,c.speed,c.handBow),air:path(f,c.flight,c.inease,c.flightBow),
    rotG:0,roll:n(c.tilt),nod:n(c.nod),bill:n(c.beak),spread:c.flutter[Math.round(f)]??-1,
    wing:n(c.wing),tail:n(c.tail),crest:0,pendant:0,bun:0,silk:0,tip:0,
    eyelid:f>=25&&f<29||f>=68&&f<85?2:f===24||f===29||f>=65&&f<68||f>=85&&f<87?1:0,
    knee:-18,chest:0,compress:1,curl:0,thumb:0,rest:0,intensity:1,fan:0,
    blinkFar:0,eyeRoll:0,wind:0,flightPhase:0,swivel:0,depth:0,volume:0,sections:undefined as SolidRule|undefined,
    light:n([[0,.65],[36,.51],[40,.86],[43,.47],[47,1],[57,.45],[68,.52],[74,1],[87,.56],[104,.62]],.8),
    camera:c.camera,focus:0,exhale:0,
 }
}
export type Action=ReturnType<typeof pencil>
export function measureHead(e:Expression){
 const r=oru(e),p=r.project
 const lobe=p(earModel(r.form,r.style.planes!,-1).at(.105,.47))
 return {tip:p(r.tip),eye:p(r.eyes[0].globe(r.goal).point),farEye:p(r.eyes[1].globe(r.goal).point),
    earring:lobe,lip:p(r.oral.inside(.5,0)),chin:p(r.form.at(0,r.form.floor))}
}
export function stage(d:Action,c=neutral(),measure=measureHead(d.e)){
 const {f,e,rotG}=d
 const skull:XY=[d.shoulder[0],d.shoulder[1]+e.lift]
 const face=(pt:XY)=>aim(skull,pt,e.roll,O)
 const nose=face(measure.tip)
 const torso:XY=[d.chest,d.knee]
 const chassis=(pt:XY)=>aim(torso,pt,d.roll)
 const billTip=chassis(aim(neck,noseOn,d.nod))
 const perch=approach(d.glove,from(nose,times(rotate(billTip,rotG),P)),d.time,c.contact)
 const wrist=from(perch,times(rotate(glove,rotG),G))
 const base=offset(perch,d.air)
 const local=(a:XY)=>aim(base,a,rotG,P)
 const beak=local(billTip),pipEye=local(chassis(aim(neck,eyesAt,d.nod)))
 const legs=[-24,24].map((x,i)=>{
   const foot:XY=[x,0],anchor:XY=[x,-6]
   const upper=chassis([x+6,-53])
   const knee=joint(anchor,upper,27,49,1)
   const toe=local(foot),pad=aim(wrist,offset(glove,[x*1.23,0]),rotG,G)
   return {knee,anchor,upper,foot,toe,pad,drift:range(toe,pad),a:angles(anchor,knee),b:angles(knee,upper)}
 })
 return {...d,nose,eye:face(measure.eye),far:face(measure.farEye),lip:face(measure.lip),chin:face(measure.chin),
     ear:face(measure.earring),pendantJoint:measure.earring,skull,torso,perch,base,wrist,beak,pipEye,legs,
     spark:local(chassis([-48,-95])),distance:range(beak,nose),billTip,
     tailPoint:local(chassis(aim([89,-88],[186,16],d.tail))),
     crestPoint:local(chassis(aim(neck,aim([18,-58],[45,-66],d.crest),d.nod))),
     ribbonEnd:face(aim([-226,-124],[-283,73+d.tip],d.silk)),
 }
}
export type Pose=ReturnType<typeof stage>
export function rough(){
 const c=neutral()
 return Array.from({length:105},(_,i)=>stage(pencil(i,c),c))
}
