/** A boot has its own last, outsole and turned cuff. The foot rotates
 * about the ankle inside it. The shaft belongs to the lower leg. */
import type {Part} from './board'
import type {Figure} from './pose'
import type {LimbSection} from './limb-section'
import {profile} from './sections'
import {signPow} from './forms'
import {type V,add,mul,dist,rotate,mix,dot,clamp,tau,lerp,norm,range,sample,close,Z,Y,X} from './space'
type Shoe=NonNullable<Figure['shoes']>
const up=(q:number)=>clamp(q)**2*(3-2*clamp(q))
const bell=(x:number,w:number)=>Math.exp(-((x/w)**2))
export const isBoot=(s:Shoe)=>s.height>=.14&&s.cut!=='slim'
const from=-.3,to=.938
const width=profile([[from,.021],[-.287,.091],[-.254,.151],[-.185,.193],[-.07,.205],[.104,.188],[.207,.182],
  [.332,.203],[.523,.248],[.643,.257],[.776,.237],[.856,.197],[.903,.141],[.931,.061],[to,.011]])
const vamp=profile([[from,-.088],[-.292,.007],[-.261,.102],[-.21,.151],[-.093,.183],[.043,.204],[.171,.174],[.271,.12],
   [.394,.045],[.545,.011],[.67,.015],[.791,.011],[.854,-.003],[.906,-.039],[.931,-.077],[to,-.097]])
export function bootLast(sign:number,floor=-.255){
 const shape=(z:number,x:number,y:number,extra=0):V=>[
  (.013-.045*up((z-.336)/.578))*sign+x*(width(z)+extra),y,z-sign*x*.033*up((z-.335)/.4)*(1-up((z-.705)/.232))]
 // Heel and forefoot both stand on the contact plane. The shank is
 // scooped between them. At the front only the toe springs off it.
 const arch=(z:number)=>.047*up((z-.081)/.051)*(1-up((z-.147)/.288))+.048*up((z-.71)/.245)+.011*up((-z-.238)/.06)
 const tread=(z:number,x:number,t:number):V=>shape(z,x,floor+lerp(arch(z),
     .096+.048*up((z-.682)/.289)+.022*up((.186-z)/.38),t),.014+.004*Math.sin(t*Math.PI))
 const upper=(z:number,u:number):V=>{
   const a=tau*u,x=signPow(Math.cos(a),.717),v=signPow(Math.sin(a),.686)
   const base=tread(z,x,1)[1]-.038
   const y=lerp(base,vamp(z),v*.5+.5)
   return shape(z,x,y,.002)
 }
 return {arch,tread,upper}
}
export function drawLast(p:Part,s:Shoe,sign:number,floor:number){
 const {tread,upper}=bootLast(sign,floor)
 const row=sample(40,t=>lerp(from,to,.5-.5*Math.cos(t*Math.PI)))
 const welt=(t:number)=>[...row.map(z=>tread(z,1,t)),...row.slice().reverse().map(z=>tread(z,-1,t))]
 const skin=row.map(z=>range(24,i=>upper(z,i/24)))
 p.skin('upper',skin,{color:s.color,weight:.94,crease:134,related:['left-leg-boot','right-leg-boot'],insideWeight:.28,envelope:true})
 // Close the outsole from side to side at each longitudinal
 // station. A single fan across a concave tread would bridge the arch.
 const n=row.length,verts=[welt(0),welt(.14),welt(.78),welt(1)].flat()
 const polygons:number[][]=[]
 for(let k=0;k<3;k++)for(let i=0;i<2*n;i++){
   const j=(i+1)%(2*n),a=2*n*k
   polygons.push([a+i,a+j,a+2*n+j,a+2*n+i])
 }
 for(let i=0;i<n-1;i++){
   const j=2*n-1-i
   polygons.push([i,j,j-1,i+1],[6*n+i,6*n+i+1,6*n+j-1,6*n+j])
 }
 p.mesh('sole',verts,polygons,{color:s.sole,weight:1.09,band:i=>i===2?s.trim:s.sole,crease:62},2*n)
 for(const [a,b] of [[-.221,.078],[.287,.858]] as const){
    const edge=sample(68,t=>{
       const angle=t*tau
       const z=lerp(a,b,.5+.5*signPow(Math.cos(angle),.61))
       return tread(z,.794*signPow(Math.sin(angle),.54),0)
    })
    p.line('tread-edge',edge,{pen:'crease',weight:.94,lift:.004})
 }
 for(const [i,z] of [-.146,-.044,.413,.559,.712].entries()){
    const groove=sample(32,t=>{
       const x=lerp(-.756,.756,t),rise=i<2?-.04:.064
       return tread(z+rise*(.5-Math.sqrt(.006+x*x)),x,0)
    })
    p.line('tread-groove',groove,{pen:'line',weight:1.38,lift:.005,load:[.18,.81,1.23,1,.46,.16]})
 }
 p.line('welt',close(welt(.89)),{pen:'line',weight:.79,lift:.004})
 p.line('heel-stack',close([...row.filter(z=>z<.092).map(z=>tread(z,1,.41)),
   ...row.filter(z=>z<.092).reverse().map(z=>tread(z,-1,.41))]),{pen:'thin',weight:.89,lift:.003})
 p.line('toe-cap',sample(28,t=>upper(.638+.072*Math.sin(Math.PI*t),.5*t)),{
    pen:'crease',lift:.004,weight:.97,load:[.15,.94,1,.87,.24]})
 for(const side of [-1,1]){
   p.line('quarter',sample(22,t=>upper(lerp(.021,.358,t),side<0?.508-.117*t*t:-.008+.117*t*t)),
     {pen:'crease',lift:.005,weight:1,load:[.3,.94,.87,.71,.32]})
   p.line('vamp-side',sample(14,t=>upper(.217+.237*t,.25+.111*side*(1-.15*t))),
     {pen:'thin',lift:.005,weight:1})
 }
 for(let i=0;i<s.laces;i++){
   const z=.247+.201*(i+.5)/s.laces
   p.line('lace',sample(19,t=>upper(z+(i%2?-.032:.032)*(t-.5),.127+.246*t)),
      {pen:'line',lift:.006,weight:1.25,pigment:s.trim,load:[.5,1,1.18,1,.51]})
 }
 for(const j of [7,15,22,29,34])p.guide('shoe-section',close(skin[j]!),'forms')
 p.guide('outsole',close(welt(0)),'forms','bone')
 p.pin('toe-cap',upper(to,.25))
 p.pin('front-tread',tread(.55,0,0))
 p.pin('back-tread',tread(-.159,0,0))
 for(const [id,k] of [['inner',-sign],['outer',sign]] as const){
    p.pin('front-'+id,tread(.55,k,0))
    p.pin('back-'+id,tread(-.159,k,0))
 }
 p.measure('shoe',{ground:floor,heel:p.world(tread(-.159,0,0)),ball:p.world(tread(.55,0,0)),width:2*width(.57)*p.size})
}

/** Shaft heights run from the ankle to the turned top. Build folds
 * across the short side of the bend and make the far side straighter.
 * Both the lining and the lip turn back into the open top. */
export function bootShaft(leg:LimbSection,s:Shoe,size:number){
 const {low,joint,tip,shin,sign}=leg
 const h=dist(joint,tip)*s.height
 const cuff=Math.min(.204*size,h*.228)
 const x=rotate(X,shin.foot),y=rotate(Y,shin.foot),z=rotate(Z,shin.foot)
 const axis=mul(leg.lower,-1)
 const bend=clamp(dot(axis,z)*1.9,-1,1)
 const ease=(s.ease??.65)
 const side=(t:number)=>low(1-s.height*t)
 const rim=side(1)
 const w=Math.max(rim.width+(.032+.029*ease)*size,(.209+.047*ease)*size)
 const d=Math.max(rim.depth+(.04+.033*ease)*size,(.223+.047*ease)*size)
 const at=(t:number,u:number,roll=0,dip=0):V=>{
    const a=tau*u,b=Math.sin(a),c=Math.cos(a)
    const f=side(t)
    const tall=up(t/.86)
    const mm=lerp(.18+.025*ease,w/size,tall)
    const nn=lerp(.211+.018*ease,d/size,tall)
    const fl=.012*up((t-.692)/.308)
    const calf=norm(add(f.x,f.z,.067*sign))
    const front=norm(add(f.z,f.x,-.067*sign))
    const q=(t*h)/size
    const clampHeight=up(h/size/.655)
    const stress=clamp(.58+.45*bend*c)
    const slope=q-.08*b*sign+.03*c
    const crease=clampHeight*ease*(stress*(.055*bell(slope-.165,.075)-.017*bell(slope-.232,.05))+
       .037*bell(q+.059*b*sign-.319,.063)*(.654+.346*c))
    const radius=roll+crease+fl
    const width=Math.max(mm,f.width/size+.024)+radius
    const depth=Math.max(nn,f.depth/size+.032)+radius
    const crown=up((t-.52)/.48)*(.03*b*sign-.024*c-.017*Math.cos(2*a))
    const adjust=(crown-dip)*size*clampHeight
    const a1=add(add(add(f.center,axis,adjust),calf,width*size*signPow(b,.9)),front,depth*size*signPow(c,.9))
    // Ease the ankle into the counter. The instep lies in the foot
    // frame. A rotated foot cannot pull the calf with it.
    const a2=add(add(add(tip,y,(q-.067)*size),x,.192*b*size),z,(-.02+.243*c)*size)
    return mix(a2,a1,up((q+.004)/Math.min(h/size*.69,.276)))
 }
 return {at,cuff,h,top:rim.center,bend,w,d}
}
export function drawShaft(p:Part,leg:LimbSection,s:Shoe,size:number){
 const {at,cuff,h,top,bend,w,d}=bootShaft(leg,s,size)
 const loop=(t:number,r=0,dip=0)=>range(32,i=>at(t,i/32,r,dip))
 const surface=sample(27,t=>loop(t))
 const related=['boot','boot-cuff','foot-upper'].map(v=>(leg.sign>0?'left':'right')+'-leg-'+v)
 p.skin('boot',surface,{color:s.color,envelope:true,insideWeight:.27,related,weight:1,cap:false,crease:122})
 const fall=cuff/size
 const cuffRows=[[.64,-.03],[0,-.03],[-.044,-.017],[-.056,.017],[.041,.033],[.372,.037],[.823,.035],[.982,.04],[1.027,.031],[.971,-.014]]
    .map(([v,k])=>loop(1,k!,v!*fall))
 p.skin('boot-cuff',cuffRows,{color:s.color,band:i=>i===6?s.trim:s.color,weight:1.15,cap:false,crease:92})
 for(const k of [3,6,8])p.line('boot-trim',close(cuffRows[k]!),{pen:k===6?'thin':'line',lift:.003,weight:k===8?1:.74})
 for(const side of [-1,1]){
    p.line('boot-stitch',sample(23,t=>at(lerp(1-cuff/h,.18,t),side*(.255-.092*t*t),.003)),
      {pen:'thin',lift:.004,weight:.97,load:[.4,.8,1,.67,.09]})
 }
 if(h>.485*size){
   for(const i of [0,1]){
      p.line('vamp-fold',sample(32,t=>{
        const u=(t-.5)*.531
        const q=i===0?.171+.077*Math.sin(tau*u)*leg.sign-.032*Math.cos(tau*u):.311-.056*Math.sin(tau*u)*leg.sign
        return at(q*size/h,u,.002)
      }),{pen:'crease',weight:i===0?.97:.78,lift:.005,load:[.04,.77,1,.57,.08]})
   }
 }
 p.pin('boot-top',top)
 p.measure('shaft',{height:h*p.size,halfWidth:w*p.size,depth:d*p.size,flex:bend})
}
