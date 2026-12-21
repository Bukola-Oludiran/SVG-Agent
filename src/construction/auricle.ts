/** The pinna is a tilted, hollow cup with a rolled rim. Height v runs
 * from the root of the lobe to the top. A pair of depth rails gives
 * its C in elevation. A second pair limits how far it flares in front. */
import type {Part} from './board'
import type {FaceStyle} from './head'
import type {Planes,designSurface} from './profile-form'
import {profile} from './sections'
import {add,clamp,lerp,range,sample,spline,tau,type V,type P} from './space'
type Plane=ReturnType<typeof designSurface>
const gauss=(x:number,r:number)=>Math.exp(-(x*x)/(r*r))
const diameters= [0,.023,.07,.15,.25,.36,.48,.64,.76,.86,.94,.978,1]
// A square root radius gives a horizontal tangent at each pole.
const rail=(z:number[])=>{
   const r=(v:number)=>Math.sqrt(Math.max(0,v*(1-v)))
   const middle=(v:number)=>lerp(z[0]!,z.at(-1)!,v)
   const q=diameters.slice(1,-1).map((v,i)=>[v,(z[i+1]!-middle(v))/r(v)] as P)
   const radius=profile([[0,q[0]![1]],...q,[1,q.at(-1)![1]]])
   return (v:number)=>middle(v)+radius(v)*r(v)
}
const posterior=rail([.095,.03,-.02,-.075,-.144,-.209,-.266,-.311,-.312,-.276,-.203,-.136,-.062])
const anterior=rail([.095,.156,.195,.196,.155,.178,.187,.211,.216,.205,.15,.077,-.062])
const spread=rail([.009,.069,.101,.118,.131,.169,.225,.28,.288,.268,.23,.178,.127])
const root=rail([.009,-.103,-.184,-.24,-.272,-.285,-.29,-.28,-.255,-.168,-.081,.008,.127])
export function earModel(f:Plane,p:Planes,sign:number){
 const origin=f.ear(sign)
 const id=sign<0?'right':'left'
 const height=.242*p.earHeight
 const base=origin[1]-.552*height
 const width=height*p.earWidth
 const section=(v:number)=>{
    const y=base+v*height
    // Keep the side-view anchor at mid-height. Tilt changes the depth of
    // a whole section. Width moves the two rails in opposite directions.
    // Neither operation alters height or flare in the front elevation.
    const tilt=height*(.5-v)*Math.tan(p.earTilt*Math.PI/180)
    const a=anterior(v),b=posterior(v)
    const t=clamp(Math.abs(v-.5)*4)
    const widen=(a-b)*.5*((v<.5?p.lobeWidth:p.rimWidth)-1)*t*t*(3-2*t)
    const front=origin[2]+width*(a+widen)+tilt,back=origin[2]+width*(b-widen)+tilt
    const mount=Math.abs(origin[0])-.014
    const pole=lerp(.009,.127,v)
    const inside=mount+height*root(v),outside=mount+height*lerp(pole,spread(v),p.earFlare)
    return {front,back,inside,outside,y}
 }
 const ring=new Map<number,[number,number]>()
 const relief=(u:number,b:number,v:number)=>{
   const a=gauss(v-.633,.303)
   const bowl=gauss(u-.04,.42)*gauss(v-.477,.194)
   const rim=gauss(u+.749,.183)*a+.48*gauss(u-.79,.16)*gauss(v-.826,.14)
   const fork=gauss(u+.35,.127)*gauss(v-.599,.174)
   const tragus=gauss(u-.645,.207)*gauss(v-.388,.106)
   // The back narrows into the concha. The top and rear rim stand
   // free of the skull. Retain thickness where the rim folds over.
   const recess=Math.max(-b,0)*gauss(u+.725,.445)*gauss(v-.66,.392)*1.23
   return b-.32*u+recess+Math.max(0,b)*(.55*rim+.2*fork+.304*tragus-.72*bowl)
 }
 const at=(v:number,u:number,face=true,offset=0):V=>{
    const {inside,outside,back,front,y}=section(v)
    u=clamp(u,-1,1)
    const b=Math.sqrt(1-u*u)
    let bounds=ring.get(v)
    if(!bounds){
      const values=range(64,i=>relief(Math.sin(i*tau/64),Math.cos(i*tau/64),v))
      bounds=[Math.min(...values),Math.max(...values)]
      ring.set(v,bounds)
    }
    const k=clamp((relief(u,face?b:-b,v)-bounds[0])/(bounds[1]-bounds[0]))
    return [sign*(lerp(inside,outside,k)+offset),y,lerp(back,front,.5+.5*u)]
 }
 const around=(v:number,t:number)=>at(v,Math.sin(-sign*tau*t),Math.cos(t*tau)>=0)
 const lobe=at(.111,.04),top=at(1,0),bottom=at(0,0)
 const bowl=at(.467,.06)
 const canal=f.motor.canal(sign)
 const rootAt=(u:number,t:number):V=>{
   const s=Math.sin(tau*t),c=Math.cos(tau*t),r=height*lerp(.095,.185,u)
   return [lerp(canal[0],bowl[0],u),lerp(canal[1],bowl[1],u)+r*s,
      lerp(canal[2],bowl[2],u)+.696*r*c]
 }
 const path=(q:P[],offset=0)=>spline(q.map(([u,v])=>[u,v,0] as V),7,false,.85)
      .map(([u,v])=>at(clamp(v),u,true,offset))
 return {canal,rootAt,bowl,at,around,section,base,top,bottom,id,sign,origin,lobe,height,path}
}
export function drawAuricle(p:Part,e:ReturnType<typeof earModel>,s:FaceStyle,small:boolean){
 const {id,at,path,around,lobe}=e
 const n=small?28:52
 const levels=sample(small?20:38,t=>.5-.5*Math.cos(t*Math.PI))
 p.skin(id+'-ear',levels.map(v=>range(n,i=>around(v,i/n))),
   {cap:false,color:s.color,weight:1.045,insideWeight:.79,underlying:'cranium'})
 p.pin(id+'-ear-top',e.top)
 p.pin(id+'-ear-base',e.bottom)
 p.pin(id+'-lobe',lobe)
 p.pin(id+'-ear-bowl',e.bowl)
 p.pin(id+'-canal',e.canal)
 // The outer line is the visible tangent of the actual cup. An extra
 // stroke along a fixed meridian would vanish as soon as the rim turns.
 const roll:P[]=[[.68,.661],[.38,.756],[.047,.837],[-.299,.829],[-.534,.747],[-.605,.622],[-.54,.487],[-.433,.416]]
 const hollow:P[]=[[.622,.594],[.28,.621],[.007,.579],[-.092,.495],[-.039,.417],[.209,.382],[.468,.324],[.374,.236]]
 const arc=(name:string,points:P[],weight:number,load:number[])=>p.line(id+'-'+name,path(points,.0007),{
    weight,load,lift:.0021,pen:'line'})
 arc('helix',roll,1.25,[0,1.26,1.17,.87,.63,0])
 arc('concha',hollow,1.32,[0,.89,1.41,.76,1.07,0])
 if(!small){
   arc('antihelix',[[-.55,.682],[-.35,.72],[-.12,.694],[.08,.661]],.8,[.05,.97,.54,0])
   arc('tragus',[[.98,.403],[.81,.424],[.676,.398],[.59,.359]],.91,[0,.97,.77,0])
 }
 if(p.board.options.scaffold==='feature-map'){
   for(const v of [.16,.36,.65,.865])p.guide('rough-cap',sample(42,t=>around(v,t)),'forms','under',.82)
   for(const u of [-1,1])p.guide('rough-side',levels.map(v=>at(v,u)),'forms','bone',1.06)
   p.guide('rough-axis',[add(e.top,[0,.01,0]),e.origin,lobe],'forms','accent',1.11)
   for(const q of [roll,hollow])p.guide('rough-map',path(q),'forms','muscle',1.04)
 }
 p.measure(id+'-auricle',{height:e.height,top:p.world(e.top),bottom:p.world(e.bottom),
   canal:p.world(e.canal),bowl:p.world(e.bowl),lobe:p.world(lobe),profile:sample(12,v=>e.section(v))})
}
