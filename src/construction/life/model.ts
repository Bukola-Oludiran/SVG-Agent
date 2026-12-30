import {actors} from './company'
import {z} from 'zod'
import {reachChain} from '../pose'
import {dot,type V,type P,add,sub,mix,cross,length,perpendicular,clamp,Y} from '../space'
import {type LifeCues,type Link,type LifeSide,type PoseRules,cues,safe,bend,lifeCues,links,sides,sight} from './cues'
import {plane,profile} from './section'
import {volume} from './volume'
import {chestFrame} from './surface'
import {supportFrame,silk as ribbons} from './props'
import {last} from './last'
import selected from './selected.json' with {type:'json'}
import basic from './basic.json' with {type:'json'}

export const learned:PoseRules=selected
export const oldForce:PoseRules={elbow:{mode:'force'},knee:{mode:'force'},forearm:{mode:'force'},calf:{mode:'force'}}
export const simpleFit:PoseRules=basic
const control=z.enum(['prior','basic','trained'])
const angle=z.number().finite()
export const lifeDrawing=z.object({
  format:z.literal('life-drawing/v1'),actor:actors,pose:lifeCues,
  azimuth:angle.min(-180).max(180).default(36),elevation:angle.min(-60).max(60).default(6),
  method:control.default('trained'),pass:z.enum(['ink','color','flat','shadows','silhouette','structure','lines','form']).default('ink'),
  shoulders:z.enum(['fitted','classic']).default('fitted'),
  neck:z.enum(['fitted','classic']).default('fitted'),
  expression:z.enum(['alert','wry','happy','focus','pensive','listen','tired','laugh']).default('alert'),
  // Increase sampling density without changing the model, expression or camera.
  quality:z.enum(['standard','detailed']).default('standard'),
  mouth:angle.min(0).max(1).optional(),blink:angle.min(0).max(1).optional(),strength:angle.min(0).max(1).optional(),
  gaze:z.tuple([angle.min(-1).max(1),angle.min(-1).max(1)]).optional(),
  seat:z.enum(['none','stool','bench','chair']).default('none'),prop:z.enum(['cup','none']).default('none'),
  scarf:z.enum(['none','short','sail']).default('none'),
  anchor:z.tuple([angle.min(-12).max(12),angle.min(-12).max(12)]).optional(),zoom:angle.min(15).max(220).optional(),
  width:z.number().int().min(180).max(3200).default(720),height:z.number().int().min(180).max(3200).default(904),
  stroke:angle.min(.48).max(1.8).default(1),
  // An artist can supply an explicit pole when the gesture calls for it.
  poles:z.object({leftArm:z.tuple([angle,angle,angle]).optional(),rightArm:z.tuple([angle,angle,angle]).optional(),
    leftLeg:z.tuple([angle,angle,angle]).optional(),rightLeg:z.tuple([angle,angle,angle]).optional()}).strict().optional(),
}).strict()
export type LifeInput=z.input<typeof lifeDrawing>
export type Aim=z.output<typeof lifeDrawing>
export type Basis={x:V,y:V,z:V}
export function basis(x:V,y:V):Basis{
  const b=safe(y),a=perpendicular(b,x)
  return {x:a,y:b,z:cross(a,b)}
}
export function move(c:V,m:Basis,x:number,y:number,z:number):V{
  return add(add(add(c,m.x,x),m.y,y),m.z,z)
}
export const blend=(a:Basis,b:Basis,t:number)=>basis(mix(a.x,b.x,t),mix(a.y,b.y,t))
export function camera(a:number,e:number){
  const eye=sight(a,e)
  const x=safe(cross(Y,eye),[1,0,0]),y=cross(eye,x)
  const pt=(v:V):P=>[dot(x,v)*100,-dot(y,v)*100]
  const depth=(v:V)=>dot(eye,v)
  return {eye,x,y,pt,depth}
}
function linksAt(pose:LifeCues,key:Link,rules:PoseRules,eye:V,pole?:V){
  const q=cues(pose,key)
  const chain=pole?reachChain(q.a,q.c,pole,q.upper,q.lower):bend(q,q.arm?rules.elbow:rules.knee)
  const b=chain.joint
  const section=plane(q,b,eye)
  const radii=profile(q,section,q.arm?rules.forearm:rules.calf)
  return {...q,b,chain,section,radii}
}
export function stage(input:LifeInput){
  const job=lifeDrawing.parse(input),{pose,actor,azimuth,elevation}=job
  const rules=job.method==='prior'?oldForce:job.method==='basic'?simpleFit:learned
  const {eye,x,y,pt,depth}=camera(azimuth,elevation)
  const measure=volume(pose)
  const p=pose.points,get=(n:string)=>p[n]!
  const limbs=Object.fromEntries(links.map(key=>[key,linksAt(pose,key,rules,eye,job.poles?.[key])])) as Record<Link,ReturnType<typeof linksAt>>
  const limb=(side:LifeSide,kind:'Arm'|'Leg')=>limbs[(side+kind)as Link]
  const joints={...p}
  for(const side of sides){
    joints[side+'Elbow']=limb(side,'Arm').b
    joints[side+'Knee']=limb(side,'Leg').b
  }
  const pair=(n:string)=>mix(get('left'+n),get('right'+n))
  const line=(n:string)=>sub(get('left'+n),get('right'+n))
  const pelvis=pair('Hip'),shoulders=pair('Shoulder')
  const hip=basis(line('Hip'),sub(get('spine'),pelvis))
  const chest=job.shoulders==='classic'?basis(line('Shoulder'),sub(get('neck'),get('spine'))):chestFrame(pose)
  const head=basis(line('Eye'),sub(get('top'),get('head')))
  const skull=add(mix(get('top'),get('chin'),.47),head.z,-.129)
  const ama=actor==='ama'
  const cap=clamp(length(sub(get('top'),get('chin')))*.96,.99,1.22)*(ama?1.045:1.015)
  const symbol=(n:string)=>pt(joints[n]!)
  const header=add(skull,head.y,cap*.86)
  // Fit the same camera to both versions. Do not recenter on an error.
  const marks=Object.values(p).concat([header,move(header,head,0,-.14,-.45),move(header,head,0,-.14,.45)])
  for(const key of links){
    const q=limbs[key]
    for(const rules of [learned,simpleFit,oldForce])marks.push(bend(q,q.arm?rules.elbow:rules.knee).joint)
  }
  const feet=sides.map(side=>last({get,job,ama,pt,limb},side))
  const floor=Math.min(...feet.map(t=>t.base[1]))-.101
  const support=supportFrame(job.seat,pelvis,hip.z,ama,measure.hips.width,floor)
  const silk=ribbons(job.scarf,get('neck'),chest,pt)
  const bounds=marks.map(pt)
  const [left,top,right,bottom]=[Math.min(...bounds.map(t=>t[0])),Math.min(...bounds.map(t=>t[1])),
    Math.max(...bounds.map(t=>t[0])),Math.max(...bounds.map(t=>t[1]))]
  const pad=ama?100:86
  const tilt=(v:V)=>Math.atan2(dot(x,v),dot(y,v))*180/Math.PI
  const angle=(m:Basis)=>Math.atan2(-dot(eye,m.x),dot(eye,m.z))
  // Include solid props and projected costume details. Keep the original
  // framing when they already fit. The camera is shared by all methods.
  let x0=left-pad,x1=right+pad,y0=top-40,y1=bottom+60
  const include=([a,b]:P,r:number)=>{
    x0=Math.min(x0,a-r);x1=Math.max(x1,a+r)
    y0=Math.min(y0,b-r);y1=Math.max(y1,b+r)
  }
  // A seated pelvis can project beyond every ankle and knee. Allow
  // for the back of the trousers, front of the hem and upper smock.
  const envelope=(c:V,b:Basis,w:number,d:number,slack:number)=>{
    const [u,v]=pt(c)
    const span=(axis:V)=>100*(slack+Math.hypot(w*dot(axis,b.x),d*dot(axis,b.z)))
    const h=span(x),k=span(y)
    x0=Math.min(x0,u-h);x1=Math.max(x1,u+h)
    y0=Math.min(y0,v-k);y1=Math.max(y1,v+k)
  }
  const width=measure.hips.width+(ama?.109:.069),deep=measure.hips.depth+(ama?.121:.077)
  envelope(move(pelvis,hip,0,-.46,-.055),hip,width*.92,deep*.92,.154)
  envelope(move(pelvis,hip,0,-.125,.215),hip,width,deep,.237)
  const lower=blend(hip,chest,.32)
  const waist=measure.waist
  envelope(move(get('waist'),lower,0,.025,.181),lower,
    ama?Math.max(waist.width+.152,width):waist.width+.049,
    ama?Math.max(waist.depth+.16,deep*.895):waist.depth+.104,.181)
  envelope(move(get('chest'),chest,0,0,.17),chest,measure.ribs.width,measure.ribs.depth,.298)
  for(const side of sides){
    include(pt(get(side+'Hip')),measure.thigh*100+16)
    include(pt(get(side+'Shoulder')),measure.bicep*100+15)
  }
  if(support)for(const p of support.bounds)include(pt(p),21)
  for(const part of silk)for(const p of part.edge)include(p,11)
  for(const foot of feet){
    for(const k of [-1,1]){
      include(foot.rim(-foot.heel,k,-.103),11)
      include(foot.rim(foot.reach,k,-.101),11)
    }
  }
  if(job.prop==='cup'){
    const c=add(mix(get('leftMiddle'),get('leftF33'),.556),[0,0,1],.024)
    include(pt(add(c,Y,.588)),31)
    include(pt(add(c,Y,-.315)),23)
  }
  // Preserve the knot when a high angle shortens the projected head axis.
  const roll=tilt(head.y)*Math.PI/180,turn=angle(head),pitch=dot(eye,head.y)
  const across=-43*Math.sin(turn),up=50+30*pitch,[sx,sy]=pt(skull)
  include([sx,sy],64*cap)
  include([sx+cap*(Math.cos(roll)*across+Math.sin(roll)*up),
    sy+cap*(Math.sin(roll)*across-Math.cos(roll)*up)],34*cap)
  const zoom=job.zoom??96*Math.min(job.width/(x1-x0),job.height/(y1-y0))
  const center:P=job.anchor?[job.anchor[0]*100,job.anchor[1]*100]:[(x0+x1)/2,(y0+y1)/2]
  return {job,p,measure,support,silk,eye,x,y,pt,depth,ama,limbs,limb,hip,chest,head,get,skull,cap,shoulders,pelvis,zoom,center,
    tilt,angle,joints,symbol}
}
export type Stage=ReturnType<typeof stage>
export type Member=ReturnType<Stage['limb']>
