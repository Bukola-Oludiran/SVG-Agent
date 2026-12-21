/** A rigid eyeball and mobile, opaque lids. The lid margin is an arc
 * on the *actual* sphere. Its outer roll meets the recessed socket. */
import {type P,type V,distance2,add,dot,clamp,sample,mix,lerp,mul,cross,norm,Y,tau} from './space'
import type {Part} from './board'
import type {FaceStyle,headSurface} from './head'
import type {eyeGeometry} from './eyes'
import {SurfacePrint} from './transfer'
import {palette} from './media'
type Ball=ReturnType<typeof eyeGeometry>
type Skull=ReturnType<typeof headSurface>
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
type Side='left'|'right'
export function orbitModel(s:FaceStyle,ball:Ball,sign:number) {
  const side:Side=sign>0?'left':'right', c=ball.origin(sign),r=ball.R, settings=s.planes!
  const shut=s.lids?.[side]??s.blink
  const action=s.acting?.[side]
  const open=1-shut, scale=r/.125
  const style=s.expressive
  // Positions are measured on the visible opening, independent of gaze.
  const outer=clamp(.956+(settings.eyeWrap*.38)+.021*s.roundness,.895,.976)
  const inner=clamp(.578*settings.eyeSweep,.49,.741)
  const from=-inner*r,to=outer*r
  const coordinate=(t:number,top:boolean):P=>{
    const x=lerp(from,to,t)
    const arc=Math.pow(Math.max(0,Math.sin(Math.PI*t)),.76-.19*s.roundness)
    const rise=settings.eyeRise+.003+style*.004+s.smile*.002
    const y=rise*(t-.5)+r*(shut*(.09*s.smile-.106)-.04)*arc
    const h=(.239+.258*style)*settings.eyeOpening*open*r
    const v=top? (.789+.085*s.roundness+.21*(.5-t)) : -(.668+.142*s.roundness+.194*t)
    const limit=.973*Math.sqrt(Math.max(0,r*r-x*x))
    // Let the cheek lift the lower lid independently. Travel dies at
    // the canthi. The margins stay on the sphere, even in a full blink.
    const travel=action?(top?.509*action.upper:.59*action.cheek)*h*arc:0
    return [x,clamp(y+h*arc*v+travel,-limit,limit)]
  }
  const skin=(u:number,v:number,height=0):V=>add(c,
    [sign*u,v,Math.sqrt(Math.max(0,(r+height)**2-u*u-v*v))])
  const rim=(t:number,top:boolean,height=0)=>skin(...coordinate(t,top),height)
  const size=(.289+.177*style)*settings.irisSize*r
  const pupil=Math.min(size*.76,(.163+.102*style)*settings.pupilSize*r)
  const sight=(target?:V)=>ball.aim(sign,target)
  const lidAt=(x:number,top:boolean)=>coordinate(clamp((sign*(x-c[0])-from)/(to-from)),top)[1]+c[1]
  const exposes=(q:V)=>{
    const x=(q[0]-c[0])*sign
    return q[2]>c[2]&&x>from&&x<to&&lidAt(q[0],false)<q[1]&&q[1]<lidAt(q[0],true)
  }
  const hoodSurface:{depth?:(x:number,y:number)=>number}={}
  return {hoodSurface,side,c,r,shut,open,scale,from,to,coordinate,skin,rim,size,pupil,sight,lidAt,exposes}
}
export type Orbit=ReturnType<typeof orbitModel>
const diam=(q:Orbit,v:V,w:V)=>sample(40,t=>add(add(q.c,v,q.r*Math.cos(t*tau)),w,q.r*Math.sin(t*tau)))
// Fit hair to the actual upper lid. A projected design on the skull
// alone disappears where the lid turns forward over the eyeball.
function lidDepth(rows:V[][]){
 const planes:Array<(x:number,y:number)=>number>=[]
 function addPlane([x,y,z]:V,[u,v,w]:V,[a,b,c]:V){
    const A=u-x,B=v-y,C=a-x,D=b-y,det=A*D-B*C
    if(Math.abs(det)<1e-13)return
    const lo=Math.min(x,u,a),hi=Math.max(x,u,a),top=Math.max(y,v,b),bottom=Math.min(y,v,b)
    planes.push((i,j)=>{
      if(i<lo||i>hi||j<bottom||j>top)return -Infinity
      const p=((i-x)*D-(j-y)*C)/det,t=((j-y)*A-(i-x)*B)/det
      return p>=-1e-8&&t>=-1e-8&&p+t<=1.00000001?z+p*(w-z)+t*(c-z):-Infinity
    })
 }
 for(let i=1;i<rows.length;i++){
    const a=rows[i-1]!,b=rows[i]!
    for(let j=1;j<a.length;j++){
      addPlane(a[j-1]!,b[j-1]!,a[j]!);addPlane(b[j-1]!,a[j]!,b[j]!)
    }
 }
 return (x:number,y:number)=>planes.reduce((z,depth)=>Math.max(z,depth(x,y)),-Infinity)
}
export function eyeForm(p:Part,h:Skull,s:FaceStyle,q:Orbit,sign:number,target:V|undefined,small:boolean){
 const {side,c,r,rim,size,pupil,shut}=q
 const {direction:g,error}=q.sight(target)
 const u=norm(cross(Y,g)),v=norm(cross(g,u))
 const view=p.cam.toEye(p.world(c))
 const faceOn=dot(p.vector(g),view)>0
 const dir=(t:number)=>add(mul(u,Math.cos(t*tau)),v,Math.sin(t*tau))
 const sphere=(a:number,t:number)=>add(add(c,g,r*Math.cos(a)),dir(t),r*Math.sin(a))
 const ring=(radius:number)=>sample(48,t=>sphere(Math.asin(radius/r),t))
 const apex=add(c,g,r)
 const feel=palette(p.board.options)
 const ink=feel.ink
 const tag=(id:string)=>side+'-'+id
 const label=(id:string,x:V)=>p.pin(tag(id),x)
 if(p.want('ink')||p.want('values'))p.trackVisible(tag('eyeball'))
 const first=p.board.faces.length
 const columns=small?27:46
 // A latitude exactly at each colour boundary prevents an iris drifting
 // onto the tangent plane of a coarse triangle at grazing angles.
 const latitudes=[...sample(small?15:25,t=>t*Math.PI),Math.asin(pupil/r),Math.asin(size/r)].sort((a,b)=>a-b)
 const ball=latitudes.map(a=>Array.from({length:columns},(_,i)=>sphere(a,-i/columns)))
 p.skin(tag('eyeball'),ball,{pen:false,cap:false,color:'#fff8e9',inkFill:'#ffffff'})
 const chart=(x:V)=>add(add(mul(u,x[0]),v,x[1]),g,x[2])
 const local=p.derived(side,w=>add(c,chart(w)),chart)
 const print=p.board.capture?undefined:new SurfacePrint(local,first)
 const disk=(id:string,radius:number,color:string,fill?:string,dx=0,dy=0)=>{
   const arc=sample(small?20:38,t=>[dx+radius*Math.cos(t*tau),dy+radius*Math.sin(t*tau),0] as V)
   print?.fill(id,[arc.slice(0,-1)],color,fill)
 }
 if(print){
   print.track('pupil')
   print.track('iris')
   disk('iris',size,s.iris,'#ffffff')
   const ring=sample(small?28:48,t=>[size*.88,size].map(d=>[d*Math.cos(t*tau),d*Math.sin(t*tau),0] as V))
   print.fill('iris-rim',ring.slice(1).map(([a,b],i)=>[ring[i]![0]!,a!,b!,ring[i]![1]!]),ink,ink)
   if(p.board.options.spot?.features!=='simple'&&s.expressive>.36){
     const cap=sample(32,t=>{
       const u=(.03+t*.94)*Math.PI
       return [size*Math.cos(u),size*Math.sin(u),0] as V
     })
     print.fill('iris-cap', [cap],ink,ink)
   }
   disk('pupil',pupil,'#221829',ink)
   // A paper notch breaks the pupil without a gradient or lighting pass.
   if(!small&&s.expressive>.1&&p.board.options.spot?.features!=='simple')
     disk('catch',.162*size,'#ffffff','#ffffff',-.311*size,.291*size)
 }
 const irisLoop=ring(size)
 const a=p.plot(irisLoop[0]!),b=p.plot(irisLoop[12]!),d=p.plot(irisLoop[24]!),e=p.plot(irisLoop[36]!)
 const xx=distance2(a,d)**2,yy=distance2(b,e)**2
 const xy=(a[0]-d[0])*(b[0]-e[0])+(a[1]-d[1])*(b[1]-e[1])
 const disc=Math.hypot(xx-yy,2*xy)
 const axisRatio=Math.sqrt(Math.max(0,xx+yy-disc)/Math.max(1e-18,xx+yy+disc))
 p.measure(tag('iris-projection'),{axisRatio,normal:dot(norm(p.vector(g)),norm(view)),orthographic:p.cam.ortho,
   lidChord:distance2(p.plot(rim(0,true)),p.plot(rim(1,true)))*p.board.options.size/2})
 p.line(tag('iris-edge'),irisLoop,{pen:'line',load:[.6,.54,1.19,1.04,.6],weight:1.05,lift:.00015})
 // Pin the eye opening separately from the center of rotation.
 label('globe',c)
 label('eye',mix(rim(.5,true),rim(.5,false)))
 label('canthus',rim(0,true));label('outer-corner',rim(1,true))
 label('iris-center',apex)
 label('upper-rim',rim(.5,true));label('lower-rim',rim(.5,false))
 if(target){
   label('sight',add(c,g,.77))
   p.guide(tag('aim'),[c,add(c,g,.77)],'landmarks','axis')
   if(error>.01)p.warn(side+' eye misses its gaze target by '+error.toFixed(2)+'°. Turn the head toward the target.')
 }
 p.measure(tag('gaze'),{origin:p.world(c),direction:norm(p.vector(g)),radius:r*p.size,error})
 // A geometric openness test. The renderer separately measures the
 // surviving projected pupil area after all intervening faces.
 let hits=0
 for(let j=0;j<10;j++)for(let i=0;i<32;i++){
   const q0=sphere(Math.asin(pupil/r*Math.sqrt((j+.5)/10)),(i+.5)/32)
   if(q.exposes(q0))hits++
 }
 p.measure(tag('exposure'),{fraction:hits/320,closure:shut,center:q.exposes(apex)})
 const orbital=(t:number,top:boolean)=>{
   const a=Math.PI*t
   const x=c[0]+sign*(-Math.cos(a)*(r+.024))
   const y=c[1]+(top?1:-1)*Math.sin(a)*(r+.014)+.008*(t-.5)
   return h.point(s.planes?.widths?sign*Math.min(sign*x,h.width(y)*.965):x,y,-.008)
 }
 const thickness=.0044*q.scale
 const margin=(t:number,top:boolean)=>rim(t,top,thickness)
 const hood=(t:number,top:boolean,k:number):V=>{
   const a=margin(t,top),b=orbital(t,top)
   if(k<=0)return a
   const [x,y]=mix(a,b,k)
   const d=(x-c[0])**2+(y-c[1])**2
   const bone=h.planes!.depth(x,y,false,false)
   // Lay the fold over the ball and bury the far edge into the brow
   // or cheek. The two rims meet all along the closed blink.
   const edge=c[2]+Math.sqrt(Math.max(0,(r+thickness)**2-d))
   const cap=lerp(a[2],bone,ease(k))+.003*Math.sin(k*Math.PI)
   const base=Math.max(lerp(edge,cap,ease(k*1.24)),edge)
   const z=lerp(base,b[2],ease((k-.44)/.56))
   const coat=lerp(edge,z,ease((d/(r*r)-1)/.19))
   return [x,y,Math.max(coat,z)]
 }
 const steps=small?20:36
 const arc=(i:number)=>(1-Math.cos(i*Math.PI))/2
 for(const top of [true,false]){
   const id=top?'upper':'lower'
   const stations=sample(steps,t=>{
     const a=arc(t)
     return [rim(a,top),...sample(small?6:10,k=>hood(a,top,k))]
   })
   if(top&&s.acting)q.hoodSurface.depth=lidDepth(stations)
   p.skin(tag(id+'-lid'),stations,{wrap:false,cap:false,pen:false,color:s.color})
   if(p.board.options.scaffold==='feature-map'){
     for(const k of [0,.35,.70])p.guide('rough-map',sample(30,t=>hood(arc(t),top,k)),'forms',k?'under':'bone',k?1:1.74)
     for(let i=1;i<6;i++){
       const line=sample(9,k=>hood(i/6,top,k))
       p.guide('rough-side',line,'forms','ghost',.94)
     }
   }
 }
 const lashes=sample(steps,t=>{
   const a=arc(t)
   const front=margin(a,true)
   const load=(.069+.104*s.expressive)*Math.sin(Math.PI*a)**.76*(.55+a)
   return [add(front,g,.0005),add(hood(a,true,load),g,.00065)]
 })
 p.skin(tag('lash-band'),lashes,{wrap:false,cap:false,color:ink,inkFill:ink,pen:false})
 p.line(tag('lid-seam'),sample(steps,t=>add(margin(arc(t),true),g,.00058)),
   {load:[.1,.76,1.17,1.65,1.1,.15],weight:1.43,lift:.0018})
 if(q.open>.075){
   p.line(tag('outer-rim'),sample(25,t=>margin(.284+.68*t,false)),
      {load:[0,.38,.69,1.21,.4],pen:'line',weight:1.21,lift:.0017})
   const bag=s.planes?.character?.lowerLid
   if(bag&&p.board.options.spot?.features!=='simple'){
     // One tapered edge over the lid, attached to the same soft surface
     // that closes around the ball. It follows a squint and foreshortens.
     const fold=sample(25,t=>hood(.267+.578*t,false,.208+.117*bag+.083*Math.sin(t*Math.PI)))
     p.line(tag('lower-fold'),fold,{load:[.05,.51,1,.76,.05],pen:'line',weight:1.46*bag,lift:.0026})
   }
   if(!small&&p.board.options.spot?.features!=='simple'){
     p.line(tag('upper-fold'),sample(26,t=>hood(.061+.76*t,true,.28)),
       {load:[0,.48,1,.65,.13],pen:'line',weight:.83,lift:.0021})
   }
 }
 if(s.expressive>.18&&p.board.options.spot?.features!=='simple'){
   // The outer taper crosses the rim instead of following the eyeball.
   const a=margin(.795,true),b=margin(.975,true)
   const end=s.planes?.widths?Math.max(0,Math.min(.018,.898*h.width(b[1])-Math.abs(b[0]))):.021
   const outside=add(b,[sign*end,.016,.011])
   const curve=sample(16,t=>{
      const q=mix(a,outside,t)
      const edge=lerp(.0048,.009,Math.sin(Math.PI*t))*(1-t*t)*s.eye
      const d=add(q,[0,-.008*Math.sin(Math.PI*t)+.005, .006*Math.sin(Math.PI*t)])
      return [add(d,Y,-edge*.42),add(d,Y,edge)]
   })
   p.skin(tag('lash-turn'),curve,{wrap:false,cap:false,color:ink,inkFill:ink,pen:false})
 }
 if(p.board.options.scaffold==='feature-map'){
   for(const arc of [diam(q,u,v),diam(q,u,g),diam(q,v,g)])p.guide('rough-cap',arc,'forms','under',1.12)
   for(const radius of [size,pupil])p.guide('rough-cap',ring(radius),'forms','muscle',1.39)
   p.guide('rough-axis',[c,add(c,g,r*1.21)],'forms','accent',1.29)
 }
 p.measure(tag('orbit'),{center:p.world(c),apex:p.world(apex),ring:irisLoop.filter((_,i)=>i%6===0).map(p.world),
    faceOn,contact:sample(8,t=>rim(t,true)).map(p.world),lower:sample(8,t=>rim(t,false)).map(p.world),
    radialThickness:thickness*p.size})
 return rim(1,true)
}

/** The hair follows the bony arch outside the top lid. The taper
 * starts on the inside and turns down towards the temporal plane. */
export function eyebrow(p:Part,h:Skull,s:FaceStyle,q:Orbit,sign:number){
 const point=browPath(h,s,q,sign)
 const ink=palette(p.board.options).ink
 const shape=sample(42,t=>[-1,0,1].map(row=>point(t,row)))
 p.skin(q.side+'-brow',shape,{wrap:false,cap:false,color:s.hairColor,inkFill:ink,pen:false})
 if(p.board.options.scaffold==='feature-map'){
    for(const v of [-1,1])p.guide('rough-map',shape.map(l=>l[v+1]!),'forms','bone',1.28)
 }
}
export function browPath(h:Skull,s:FaceStyle,q:Orbit,sign:number){
 const pitch=s.browTilt*sign
 const a=s.acting?.[q.side]
 // For acting, set three stations independently relative to the eye,
 // then carry the strand around the bony arch in the same head frame.
 const unit=2*Math.abs(q.c[0]),style=s.planes?.character
 const near=a?q.c[1]+unit*(.216+.345*a.inner):.053+s.brow*.041+.018*pitch+s.expressive*.03
 const crest=a?q.c[1]+unit*(.324+.273*a.arch):.074+s.brow*.02+.025*pitch+s.expressive*.035
 const tail=a?q.c[1]+unit*(.188+.252*a.tail):.041+s.brow*.011+.012*pitch+s.expressive*.016
 return (t:number,row:number):V=>{
   const width=s.planes?.widths
   const tip=width?Math.min(.303,Math.abs(q.c[0])+1.27*q.r,.405*Math.min(width.orbit,width.temple)):.29
   const x=a?sign*lerp(.058+.018*Math.min(a.inner,0),tip,t):width?sign*lerp(.061,tip,t):sign*(.061+t*.229)
   const peak=a?.703:.673
   const f=t<peak?t/peak:(t-peak)/(a?1-peak:.327)
   const start=a?lerp(f,1-(1-f)**2,.19+.46*clamp(a.inner)):f*(2-f)
   const center=(t<peak?lerp(near,crest,start):lerp(crest,tail,Math.pow(f,1.37)))+(a?0:.59*(s.planes?.eyeLevel??0))
   const top=q.lidAt(x,true)
   const travel=style?.browArch??0
   const thick=(.001+(.009+.001*pitch)*ease(t/.056)*ease((1-t)/.54))*(1-.18*t)
   const delta=travel*(.041*Math.sin(Math.PI*t**1.78)-.005)+(style?.browRest??0)*.049*(1-t)**1.53
   const y=Math.max(center+delta,top+(a?.016:.031))+row*thick*(style?.browWeight??1)
   const raw=h.planes!.depth(x,y,false,false)
   const d=(q.r+.005)**2-(x-q.c[0])**2-(y-q.c[1])**2
   const ball=width&&d<0?-Infinity:q.c[2]+Math.sqrt(Math.max(0,d))
   const skull=h.depth(x,y)
   const z=Math.max(skull,raw,ball,q.hoodSurface.depth?.(x,y)??-Infinity)
   return [x,y,z+(a?.0038:.0021)+.0015*(1-row*row)]
 }
}
