import type {Part,Pen} from './board'
import {type V,add,sample,range,close,lerp,distance2,Y} from './space'
export function box(p:Part,point:(q:V)=>V,w:number,h:number,d:number,pen:Pen='under'){
 const ring=(z:number)=>[[-w,-h,z],[w,-h,z],[w,h,z],[-w,h,z]].map(q=>point(q as V))
 const a=ring(d),b=ring(-d)
 p.guide('rough-box',close(a),'forms',pen,1.18)
 p.guide('rough-box',close(b),'forms','ghost',.96)
 for(let i=0;i<4;i++)p.guide('rough-box',[a[i]!,b[i]!],'forms','under',.82)
}
import {type FaceStyle,type headSurface} from './head'
import {type P,X,Z,O,clamp,dot,det,lerp2,norm,mix,tau,spline} from './space'
import {locateMouth} from './mouth-policy'
import {isHeadStage} from './ink-policy'
import {oralModel} from './oral'
import {earModel} from './auricle'
import {noseModel} from './nasal'
import {rootGuide,skullGuide,mandibleGuide,toothGuide} from './head-guides'

type Skull=ReturnType<typeof headSurface>
const sidePoint=(z:number,y:number):V=>[0,y,z]
/** A true side plane in the local coordinates of the head. The book's
 * square is a guide, not a requirement that the outline fill all four
 * sides. Keep projection diagnostics separate from anatomy. */
export function measureProfile(h:Skull,outer:V,ear:V){
 const {point,at,planes}=h
 const brow=point(0,.07)
 const front=brow[2],base=point(0,-.22),tip=point(0,planes?.tip??-.17)
 const upper=point(0,planes?.upper??-.30),lower=point(0,planes?.lower??-.338)
 const chin=point(0,planes?.chinY??-.445),seat=point(0,planes?.floor??-.5)
 const back=([.30,0,-.20,-.25,-.35,-.45]).map(y=>planes?sidePoint(planes.behind(y),y):at(.5,y))
 const [back20,back50,back70,back75,jaw85,jaw95]=back.map(q=>front-q[2]) as [number,number,number,number,number,number]
 const stations={back20,back50,back70,back75,jaw85,jaw95,ear:front-ear[2],eye:front-outer[2],nose:tip[2]-front,
   upper:upper[2]-front,lower:lower[2]-front,chin:chin[2]-front}
 const landmarks={brow,outer,ear,tip,base,upper,lower,chin,seat}
 const project=(q:V)=>q[2]-lerp(tip[2],seat[2],(q[1]-tip[1])/(seat[1]-tip[1]))
 return {front,landmarks,stations,upperLead:upper[2]-lower[2],upperOffset:project(upper),lowerOffset:project(lower),chinOffset:project(chin),guide:[tip,seat],
   square:[sidePoint(front-1,.5),sidePoint(front,.5),sidePoint(front,-.5),sidePoint(front-1,-.5)] as [V,V,V,V]}
}
/** Parallel page lines can still look sheared when the wrong volumes
 * are joined. This estimate concerns only the projected local square. */
export function squareAxes(square:P[]){
 const [a,b,,d]=square as [P,P,P,P]
 const w=distance2(a,b),h=distance2(a,d)
 if(w<1e-7||h<1e-7)return null
 const cosine=((b[0]-a[0])*(d[0]-a[0])+(b[1]-a[1])*(d[1]-a[1]))/(w*h)
 return {angle:Math.acos(clamp(cosine,-1,1))*180/Math.PI,aspect:w/h}
}
function block(p:Part,h:Skull,eye:V,ear:V,sign:number){
 const {at,point,width}=h
 const level=h.planes?.yAt??((v:number)=>v)
 const w=width(.04),b=h.planes?.plumb??.375
 const deeper=at(.5,.085)[2]
 box(p,q=>add(q,[0,0,(b+deeper)*.5]),w,.50,(b-deeper)/2,'under')
 // Circumferential bands are split at the camera-facing meridian.
 const line=p.cam.toEye(p.world(O)),axis=Math.atan2(dot(line,p.vector(X)),dot(line,p.vector(Z)))/tau
 for(const y of [.27,.064,-.01,-.22,-.354]){
   p.guide('rough-cap',sample(32,t=>at(axis+.25+.5*t,y)),'forms','ghost',.8)
   p.guide('rough-cap',sample(32,t=>at(axis-.25+.5*t,y)),'forms',y===-.01?'accent':'under',y===-.01?1.6:1)
 }
 for(const id of [-1,1]){
   const rim=sample(57,t=>{
     const y=h.planes?.yAt(-.5*Math.cos(t*Math.PI))??(-.5*Math.cos(t*Math.PI))
     const pts=range(104,i=>at(i/104,y))
     return pts.reduce((a,b)=>id*p.plot(a)[0]>id*p.plot(b)[0]?a:b)
   })
   p.guide('rough-side',rim,'forms','bone',1.4)
 }
 p.guide('rough-axis',sample(98,t=>point(0,h.planes?.yAt(.5*Math.cos(t*Math.PI))??(.5*Math.cos(t*Math.PI)))),'forms','accent',1.57)
 p.guide('rough-axis',sample(98,t=>at(.5,level(.5*Math.cos(t*Math.PI)))),'forms','bone',1.15)
 const hTurn=h.planes?.bone.corner[1]??-.35
 const jaw:V=h.planes?[sign*h.planes.bone.angleX(hTurn,width(hTurn)),hTurn,h.planes.bone.rail(hTurn)]:
   [sign*width(hTurn),hTurn,h.depth(width(hTurn),hTurn)]
 p.guide('rough-side',[add(ear,Y,.11),add(ear,Y,-.12),jaw,point(sign*width(level(-.47))*.85,level(-.47)),point(0,level(-.5))],'forms','muscle',1.26)
 p.guide('rough-map',[add(ear,Y,.11),eye,point(sign*.215,-.11),point(sign*.174,-.22),point(sign*.099,-.431)],'forms','bone',1.22)
 p.guide('rough-cap',sample(48,t=>add(add(ear,Z,.082*Math.cos(tau*t)),Y,.132*Math.sin(tau*t))),'forms','bone',1.18)
 p.guide('rough-cap',sample(48,t=>add(add([sign*w,.107,(b+deeper)*.5],Z,.303*Math.cos(tau*t)),Y,.292*Math.sin(tau*t))),'forms','under')
 p.measure('head-block',{jaw:p.world(jaw),eye:p.world(eye),ear:p.world(ear),plumb:b})
}
function sideRuler(p:Part,h:Skull,outer:V,ear:V,mark:(q:V,pen?:Pen)=>void){
 const ruler=measureProfile(h,outer,ear)
 const {front:b,landmarks:f,square}=ruler
 const screen=square.map(p.plot),axes=squareAxes(screen)
 const local=norm(p.cam.toEye(p.world(O)))
 const side=Math.abs(dot(local,p.vector(X))/p.size)
 const trueSide=p.cam.ortho&&Math.abs(side-1)<1e-8
 p.measure('profile-ruler',{...ruler,screen,axes,trueSide,world:square.map(p.world)})
 p.guide('rough-box',close(square),'forms','bone',1.14)
 for(const y of [.25,0,-.25]){
   p.guide('rough-map',[sidePoint(b-1,y),sidePoint(b+.118,y)],'forms',y?'under':'accent',y?1.05:1.3)
 }
 for(const depth of [b-.5,b]){
   p.guide('rough-axis',[sidePoint(depth,.51),sidePoint(depth,-.51)],'forms',depth===b?'accent':'bone',1.1)
 }
 // The eye, brow and nose give an ear band. It can sit either side of
 // the square midpoint. The sloping tangent keeps the lip leads legible.
 for(const y of [.07,-.22])p.guide('rough-map',[sidePoint(ear[2]-.128,y),sidePoint(b+.08,y)],'forms','ghost',1.04)
 p.guide('rough-side',[f.tip,f.seat],'forms','muscle',1.48)
 for(const q of [f.base,f.tip,f.upper,f.lower,f.chin,f.seat]){
   p.guide('rough-axis',[sidePoint(b,q[1]),q],'forms','bone',1.22)
   mark(q,'accent')
 }
 if(h.planes){
   const arc=h.planes.occiput
   p.guide('rough-cap',sample(64,t=>arc.circle(t*arc.limit)),'forms','bone',1.23)
   mark(arc.join,'bone')
 }else p.guide('rough-side',[ear,h.at(.5,-.35),f.seat],'forms','under',1.23)
 mark(f.outer,'bone');mark(ear,'bone')
}
/** Separate the three proportion guides. All start on the local face,
 * then turn into the actual view. Do not re-divide a projected chord. */
export function faceRuler(p:Part,h:Skull,s:FaceStyle,eyes:V[],mouth:(t:number,part:number)=>V,lipTurns:[P,P]){
 const layer=p.board.options.scaffold
 if(!layer||layer==='neck-map'||!isHeadStage(layer)||!p.want('forms'))return
 const {point,depth}=h
 const look=norm(p.cam.toEye(p.world(O)))
 const sign=dot(look,p.vector(X))>0?1:-1
 const ear:V=h.planes?.ear(sign)??[(.352+.021*s.expressive)*sign,-.074,-.018]
 const outer=eyes[sign>0?1:0]!
 const scale=distance2(p.plot(O),p.cam.plot(add(p.world(O),p.cam.right,p.size)))
 const radius=clamp(scale*.0074,.002,.013)
 const mark=(q:V,pen:Pen='accent')=>p.dot('rough-mark',p.plot(q),'forms',pen,radius)
 if(layer==='ear-map'||layer==='dental-arch'||layer==='jaw-map'||layer==='mouth-core'||layer==='skull-map'){
    if(!h.planes||!s.planes)throw Error('Use a volume head for this construction study.')
    const f=h.planes
    if(layer==='skull-map')return skullGuide(p,f,s,sign,mark)
    if(layer==='jaw-map')return mandibleGuide(p,f,s,sign,mark)
    if(layer==='ear-map'){
       const model=earModel(f,s.planes,sign)
       const cy=.061,z=(f.plumb+h.at(.5,.08)[2])/2,x=sign*h.width(.022)
       const center:V=[x,cy,z]
       p.guide('rough-cap',sample(72,t=>[x,cy+.281*Math.sin(tau*t),z+.299*Math.cos(tau*t)]),'forms','under',1.25)
       p.guide('rough-side',[add(center,Z,-.30),add(center,Z,.30)],'forms','bone',1.38)
       p.guide('rough-side',[add(center,Y,-.281),add(center,Y,.281)],'forms','bone',1.15)
       for(const y of [.07,-.22]){
          const end=point(0,y)
          p.guide('rough-map',[end,[0,y,ear[2]],[ear[0],y,ear[2]]],'forms','under',1.04)
          p.guide('rough-cap',sample(48,t=>f.cranium(t*sign*.324,y)),'forms','ghost',1)
          mark(end,'muscle')
       }
       const cheek=[model.top,point(sign*.284,-.052),point(sign*.205,-.145),point(sign*.191,-.254),
          [sign*f.bone.angleX(f.bone.corner[1],f.width(f.bone.corner[1])),f.bone.corner[1],f.bone.rail(f.bone.corner[1])] as V]
       rootGuide(p,model)
       p.guide('rough-map',spline(cheek,10,false,.93),'forms','muscle',1.17)
       for(const u of [-1,1])p.guide('rough-cap',sample(38,t=>model.at(.5-.5*Math.cos(t*Math.PI),u)),'forms','bone',1.36)
       for(const v of [.16,.45,.748])p.guide('rough-cap',sample(52,t=>model.around(v,t)),'forms','under',1.15)
       p.guide('rough-axis',[model.top,model.bottom],'forms','accent',1.42)
       const joint=f.motor.joint(sign),mastoid=f.motor.mastoid(sign)
       p.guide('rough-map',[mastoid,model.canal,joint],'forms','bone',1.27)
       for(const a of [model.top,model.bottom,model.lobe,model.bowl,model.canal,joint,mastoid])mark(a)
       p.measure('ear-ruler',{side:model.id,band:[.07,-.22],height:model.height,top:model.top[1],bottom:model.bottom[1],
          behind:ear[2]<z,canal:p.world(model.canal),bowl:p.world(model.bowl),joint:p.world(joint),mastoid:p.world(mastoid),axis:[model.top,model.bottom].map(p.world),center:p.world(center),cheek:cheek.map(p.world)})
    }else toothGuide(p,f,s,mark,layer==='mouth-core')
    return
 }
 if(layer==='feature-map'){
   const center=point(0,h.planes?.seam??-.31)
   const tilt=dot(look,p.vector(X))/p.size
   for(const id of [-1,1]){
     const rim=sample(90,t=>{
       const y=h.planes?.yAt(-.5*Math.cos(t*Math.PI))??(-.5*Math.cos(t*Math.PI))
       return range(112,i=>h.at(i/112,y)).reduce((a,b)=>id*p.plot(a)[0]>id*p.plot(b)[0]?a:b)
     })
     p.guide('rough-side',rim,'forms','bone',1.34)
     if(Math.abs(tilt)<.22||tilt*id>0){
       const e=h.planes?.ear(id)??ear
       p.guide('rough-map',spline([add(e,Y,.105),point(id*.255,-.10),point(id*.207,-.204),h.at(id*.25,-.325)]),'forms','under',1.17)
     }
   }
   const fold=h.planes?.fold??-.396
   p.guide('rough-cap',sample(62,t=>{
     const y=lerp(fold,-.22,.5+.5*Math.cos(t*tau)),x=.142*Math.sin(t*tau)
     return [x,y,h.planes?.bed(x,y)??depth(x,y)]
   }),'forms','bone',1.22)
   mark(center)
   p.guide('rough-axis',sample(70,t=>point(0,h.planes?.yAt(.5*Math.cos(t*Math.PI))??(.5*Math.cos(t*Math.PI)))),'forms','under',1.2)
   for(const y of [.07,-.01,-.22,-.35])p.guide('rough-cap',sample(60,t=>h.at(t,y)),'forms','ghost',.75)
   return
 }
 if(layer==='head-block')return block(p,h,outer,ear,sign)
 if(layer==='profile-map')return sideRuler(p,h,outer,ear,mark)
 const level=h.globes?.y??-.01
 const width=h.width(level)
 const center=mouth(.5,0),corners=[mouth(0,0),mouth(1,0)]
 p.guide('rough-map',sample(96,t=>point(0,lerp(h.planes?.yAt(-.49)??-.49,.495,t))),'forms','accent',1.22)
 if(layer==='mouth-map'){
   // Both rays go through actual feature stations. The mouth lies on
   // its own level for this exercise, regardless of the smile.
   const bridge=point(0,.036),nose=point(0,-.22)
   const noseForm=h.planes?noseModel(h.planes,s):undefined
   const rolling=h.planes?oralModel(h.planes,s):undefined
   const wings=[-1,1].map(n=>noseForm?.alar(n).front(.999,0)??point(n*.082,-.203))
   const turns=rolling?[.286,.714].map(t=>rolling.lip(t,false,.85)):lipTurns.map(([x,y])=>point(x,y))
   const ray=(a:V,via:V,y:number,pen:Pen)=>{
     const b=mix(a,via,(y-a[1])/(via[1]-a[1]))
     const edge=h.width(y)
     const q:V=[b[0],y,depth(clamp(b[0],-edge,edge),y)]
     p.guide('rough-axis',[a,via,q],'forms',pen,1.4)
     mark(via,pen);mark(q,pen)
     return q
   }
   const lips=wings.map(q=>ray(bridge,q,center[1],'bone'))
   const chin=turns.map(q=>ray(nose,q,h.planes?.yAt(-.471)??-.471,'muscle'))
   p.guide('rough-map',lips,'forms','bone',1.16)
   p.guide('rough-map',chin,'forms','muscle',1.16)
   corners.forEach(q=>mark(q))
   mark(bridge,'bone');mark(nose,'muscle')
   p.measure('mouth-ruler',{bridge:p.world(bridge),base:p.world(nose),wings:wings.map(p.world),turns:turns.map(p.world),
        lips:lips.map(p.world),chin:chin.map(p.world),corners:corners.map(p.world),
        suggestedWidth:lips[1]![0]-lips[0]![0],width:corners[1]![0]-corners[0]![0],
        suggestedChin:chin[1]![0]-chin[0]![0],chinChord:h.width(h.planes?.yAt(-.471)??-.471)*2})
   return
 }
 const ticks=range(6,i=>point(lerp(-width,width,i/5),level))
 for(const [i,t] of ticks.entries()){
   const x=lerp(-width,width,i/5)
   p.guide('rough-mark',[add(t,Y,-.026),add(t,Y,.026)],'forms','accent',1.01)
   p.guide('rough-map',sample(15,u=>point(x,level+lerp(-.108,.085,u))),'forms','under')
 }
 p.guide('rough-map',sample(80,t=>point(lerp(-width,width,t),level)),'forms','bone',1.1)
 const [left,right]=eyes as [V,V]
 const midpoint=mix(left,right)
 const apex=point(0,midpoint[1]-Math.sqrt(3)*Math.abs(right[0]-left[0])/2)
 const triangle=[left,right,apex]
 p.guide('rough-axis',close(triangle),'forms','muscle',1.22)
 for(const q of triangle)mark(q,'muscle')
 const screen=ticks.map(p.plot)
 const intervals=screen.slice(1).map((q,i)=>distance2(q,screen[i]!))
 const a=p.plot(left),b=p.plot(right),chin=p.plot(point(0,h.planes?.floor??-.5)),nose=p.plot(point(0,-.22))
 // Use the 2D tool only on near-frontal views. A side or rear projection
 // can collapse the eye axis, or put the far corner behind the cranium.
 const safe=dot(look,p.vector(Z))>.82*p.size && distance2(a,b)>1e-7&&Math.abs(det(a,b,chin))>1e-10
 const estimate=safe?locateMouth({eyes:[a,b],nose,chin}):null
 const target=lerp2(p.plot(corners[0]!),p.plot(corners[1]!),.5)
 if(estimate&&!estimate.caution)p.dot('rough-mark',estimate.center,'forms','bone',radius)
 mark(center)
 p.measure('face-ruler',{referenceWidth:2*width/5,world:ticks.map(p.world),screen,intervals,
   triangle:triangle.map(p.world),triangleInPlane:[[left[0],left[1]],[right[0],right[1]],[0,apex[1]]],
   corners:corners.map(p.world),estimate,target})
}
