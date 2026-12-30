/** The lower dental arcade, body and chin share a transverse hinge.
 * All dimensions are in closed head heights. Keep the camera independent.
 * Local Y points up and Z points from the ear toward the incisors. */
import type {Planes} from './profile-form'
import {type V,lerp,clamp} from './space'
import {jawCorner,simpleJaw} from './jaw-rule'
import {fittedJaw} from './jaw-performance'
import {dentalCore} from './dental'
import {profile} from './sections'

const ease=(x:number)=>clamp(x)**2*(3-2*clamp(x))
function hingeAngle(p:Planes,opening:number){
 const travel=p.lipTravel??.047
 return p.jawSwing*Math.min(.215,Math.max(0,(opening-travel)*2.03))
}
export function mandibularMotion(p:Planes,earY:number,earZ:number,opening:number,base:number,chin:number,lower:number){
 // The hinge lies ahead of the opening of the ear. Changing the flare
 // or height of the rim does not change the center of rotation.
 const site=(sign:number):V=>[.302*sign,earY-.0126,earZ-.010]
 const canal=(sign:number):V=>[.291*sign,earY-.018,earZ+.005]
 const mastoid=(sign:number):V=>[.246*sign,earY-.135,earZ-.061]
 const y=earY-.005,z=earZ+.063+p.hingeAdvance
 const angle=hingeAngle(p,opening)
 const c=Math.cos(angle),s=Math.sin(angle)
 // For the wider openings add a short glide on the articular slope.
 const glide=.024*ease((angle-.087)/.164)
 const turn=([x,v,w]:V):V=>[x,y+(v-y)*c-(w-z)*s-glide*.41,z+(v-y)*s+(w-z)*c+glide]
 const joint=(sign:number):V=>[.286*sign,y,z]
 const rest:V=[0,-.451,chin]
 const foot:V=[0,-.5,base]
 const face=turn(rest),seat=turn(foot)
 const lowerLip=turn([0,-.343,lower])
 const core=dentalCore(p,turn)
 const upperArc=core.upper.edge,lowerArc=core.lower.edge
 const drop=-.343-lowerLip[1]
 return {core,site,foot,joint,canal,mastoid,glide,turn,angle,drop,face,rest,seat,lowerLip,upperArc,lowerArc}
}

type Drive=ReturnType<typeof mandibularMotion>
/** The back edge of a jaw is a pair of rails under the cheek bones.
 * The center behind the chin is recessed. A neck can enter there
 * without hiding the mandibular border in profile. */
export function jawSections(p:Planes,drive:Drive,back85:number,back95:number){
 const joint=drive.joint(1)
 const ear=drive.site(1)
 const rule=p.jawRule==='simple'?simpleJaw:fittedJaw
 const [z,v]=jawCorner([ear[2],-ear[1]],[drive.foot[2],-drive.foot[1]],rule)
 const y=clamp(-v+p.jawAngleHeight,-.373,-.252)
 const z0=clamp(z+p.angleAdvance+(1-p.jawDepth)*.112,ear[2]+.042,drive.foot[2]-.137)
 const corner=drive.turn([0,y,z0])
 const floor=drive.seat[1],base=drive.seat[2],chinY=drive.face[1]
 // Convert heights in the neutral drawing to the moving lower face. No
 // global scale is applied. The chin runs on the same arc as the teeth.
 const heights=profile([[-.5,floor],[-.451,chinY],[-.39,-.39-drive.drop*.64],
   [-.302,-.302-drive.drop*.18],[-.230,-.230],[.5,.5]])
 const yAt=(h:number)=>h>=-.230?h:heights(h)
 // Round the intersection of the two runs. Use signed distances
 // along each run so the height samples stay ordered even for a wide bite.
 const h=clamp(corner[1],floor+.097,-.233)
 const zc=corner[2]
 const ramus=drive.turn([0,ear[1]-.035,ear[2]+.031])
 const ca=(k:number)=>lerp(h,floor,k)
 const onRamus=(a:number)=>lerp(zc,ramus[2],clamp((a-h)/Math.max(.03,ramus[1]-h)))
 const run=base-zc
 const under=lerp(h,-.179,.29)
 const end=lerp(ca(.42),ca(.67),.24)
 const shape=clamp(.46+(back95-.154)*.78+(back85+.022)*.44,.36,.58)
 const rail=profile([
    [floor,base-.003],[ca(.979),base-(.104+.089*p.jawSweep)*run],
    [ca(.86),base-(.282+.157*p.jawSweep)*run],
    [ca(.70),base-(.424+.167*p.jawSweep)*run],
    [end,zc+(shape*.82-.112*p.jawSweep)*run],
    [ca(.235),zc+(.183-.062*p.jawSweep)*run],
    [h,zc+.034*run],[under,onRamus(under)+.0015],
    [-.18,onRamus(-.18)],[-.15,onRamus(-.15)],
    [Math.max(-.14,joint[1]),joint[2]],[.5,joint[2]],
 ])
 // The jaw is deepest near its two lower corners. The sides of the
 // front block join the body before it rolls under the chin.
 const outward=profile([[floor,.001],[lerp(floor,chinY,.28),.025],[chinY,.050],
   [yAt(-.407),.054],[yAt(-.348),.048],[yAt(-.297),.038],[-.17,.025],[.5,.023]])
 const side=(h:number)=>rail(h)+outward(h)
 const weight=(h:number)=>ease((-.078-h)/.081)
 const radius=(h:number)=>.47+.281*ease((-.255-h)/.129)
 const back=(h:number,b:number,nape:number,edge:number)=>{
    const d=rail(h),w=weight(h)
    if(w<=0)return lerp(edge,nape,b)
    const r=radius(h)
    if(b<=r)return lerp(lerp(edge,nape,b),lerp(d,edge,(1-b/r)**2),w)
    const u=(b-r)/(1-r)
    // The floor of the mouth bridges the two sides. Leave a shallow
    // recess for the neck. A deep V exposes a step in a view from below.
    const center=lerp(d,nape,ease(u))
    return lerp(lerp(edge,nape,b),center,w)
 }
 const angleX=(h:number,width:number)=>width*Math.sqrt(1-radius(h)**2*weight(h))
 return {floor,chinY,base,corner,rule,radius,rail,side,back,weight,angleX,yAt}
}
