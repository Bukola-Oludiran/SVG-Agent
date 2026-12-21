/** A construction in head coordinates. The temporal arch, canal and
 * socket belong to the skull. The mandibular head, descending branch,
 * body, lower arch and chin move as one solid under the cheek. */
import type {Part} from './board'
import type {FaceStyle} from './head'
import type {designSurface} from './profile-form'
import {type V,add,mix,spline,sample,lerp,clamp,tau} from './space'
type Volume=ReturnType<typeof designSurface>
export function jawModel(f:Volume,s:FaceStyle){
 const {motor:d,bone:b,core}=f
 const p=s.planes!
 const tip=f.point(0,f.tip),root=f.point(0,-.22)
 const endY=(root[1]+f.floor)*.5
 const median:V=[0,endY,f.plumb]
 const guide=[tip,d.seat] as const
 const diagonal=(y:number):V=>[0,y,f.diagonal(y)]
 const offsets={upper:f.upperZ-f.diagonal(f.upper),lower:f.lowerZ-f.diagonal(f.lower),
    chin:f.chin-f.diagonal(f.chinY)}
 const upper=core.upper.at(.5),lower=core.lower.at(.5)
 const atSide=(sign:number)=>{
    const signX=sign<0?-1:1
    const size=s.jaw*p.jawTurn
    const fixed=d.joint(signX)
    const canal=d.canal(signX),mastoid=d.mastoid(signX)
    const condyle=d.turn(fixed)
    const angle:V=[signX*.18*size,b.corner[1],b.corner[2]]
    const shift=(q:V,v:V)=>add(q,add(d.turn(v),d.turn([0,0,0]),-1))
    // The intersection of the two construction lines falls outside
    // the rounded skin. Offset inward to place the actual bony turn.
    const gonion=shift(angle,[0,.011,.029])
    const eye:V=[signX*.217,-.093,.194]
    const temple=spline([add(fixed,[0,.036,-.051]),add(fixed,[signX*.017,.038,.042]),
        [signX*.302,-.027,.098],eye],8,false,.85)
    const chin=d.turn([signX*.061*s.jaw*p.chinWidth,-.481,d.foot[2]-.032])
    const lipSide=d.turn([signX*.083*s.jaw*p.chinWidth,-.425,d.rest[2]-.066])
    const neck=d.turn([signX*.253,lerp(fixed[1],-.275,.57),fixed[2]+.018])
    const notch=d.turn([signX*.252,fixed[1]-.058,fixed[2]+.078])
    const coronoid=d.turn([signX*.218,fixed[1]-.012,fixed[2]+.135])
    const backTooth=core.lower.at(signX>0?1:0,1)
    const shelf=mix(d.turn([signX*.165*size,-.36,.114]),backTooth,.26)
    const body=spline([gonion,mix(gonion,chin,.42),chin],7,false,.86)
    const lowerRun=spline([condyle,neck,gonion,...body.slice(6,9),chin],6,false,.81)
    const topRun=spline([condyle,notch,coronoid,shelf,backTooth,lipSide,chin],6,false,.85)
    const rootEar=f.ear(signX)
    const front=add(rootEar,[0,-.017,.04])
    // In side elevation the cheek swings down from the front of the
    // ear, arriving halfway from the nose base to the chin base.
    const cheek=spline([front,f.at(signX*.234,-.155),f.at(signX*.197,-.241),
       f.at(signX*.144,lerp(-.262,endY,.53)),f.at(signX*.08,lerp(-.267,endY,.85)),median],8,false,.82)
    const socket=(u:number):V=>add(fixed,[0,.023*Math.sin(tau*u),.026*Math.cos(tau*u)])
    const head=(u:number):V=>add(condyle,[0,.017*Math.sin(tau*u),.021*Math.cos(tau*u)])
    return {id:signX<0?'right':'left',sign:signX,angle,gonion,condyle,canal,mastoid,temple,chin,lipSide,cheek,
      lowerRun,topRun,backTooth,head,socket,fixed,neck,coronoid,shelf,notch}
 }
 const right=atSide(-1),left=atSide(1)
 const cut=(t:number):V=>{
   const x=clamp(t)*2-1
   const q=mix(right.chin,left.chin,t)
   return mix(q,mix(d.face,d.seat,.677),1-x*x)
 }
 const border=[...right.lowerRun,...sample(16,cut).slice(1,-1),...left.lowerRun.slice().reverse()]
 return {left,right,lower,upper,border,cut,median,guide,diagonal,offsets,slope:f.slope,tip,root}
}
export type Jaw=ReturnType<typeof jawModel>
export function recordJaw(p:Part,f:Volume,j:Jaw){
 for(const k of [j.left,j.right]){
   for(const [name,q] of [['hinge',k.fixed],['condyle',k.condyle],['jaw-angle',k.gonion],
     ['mastoid',k.mastoid],['chin-side',k.chin]] as const)p.pin(k.id+'-'+name,q)
 }
 p.pin('upper-incisor',j.upper)
 p.pin('lower-incisor',j.lower)
 p.pin('chin-front',f.motor.face)
 p.measure('jaw-motion',{degrees:f.motor.angle*180/Math.PI,glide:f.motor.glide,
   rule:f.bone.rule,seat:p.world(f.motor.seat),socket:[j.right.fixed,j.left.fixed].map(p.world),
   condyles:[j.right.condyle,j.left.condyle].map(p.world),corners:[j.right.gonion,j.left.gonion].map(p.world),
   upper:p.world(j.upper),lower:p.world(j.lower)})
 p.measure('nose-chin',{guide:j.guide.map(p.world),slope:j.slope,offsets:j.offsets,
    units:'signed forward distance in closed head heights',cheekTarget:p.world(j.median)})
}
