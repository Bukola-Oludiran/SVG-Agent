/** Pip's escapement. Each rim and the six spokes share one camera.
 * The centre of the front face stays on the shaft at z = 0. */
import {type SolidRule,section} from '../../src/motion/acting/solid.ts'
import {type Pt,fill,at,spot,ink,gold,gloss,span,group,trans,line,fx,alpha,star} from './pen.mts'
const rim='url(#gilt)',dark='#12213c'
export function escapement(yaw:number,pitch:number,turn:number,rule:SolidRule,detail:number){
 const plane=section({yaw,pitch,distance:436},rule)
 const p=(r:number,t:number,z=0):Pt=>plane.point([r*Math.cos(t),r*Math.sin(t),z]).xy
 const arc=(r:number,z:number,a=0,b=2*Math.PI,n=24)=>span(n,t=>p(r,a+(b-a)*t,z))
 const path=(points:Pt[])=>'M'+points.map(at).join('L')+'Z'
 const ring=(r:number,z:number,color:string,w=1.54,edge=ink)=>fill(path(arc(r,z)),color,w,edge)
 const angle=turn*Math.PI/180
 const shaft=p(0,0)
 const tangent=Math.atan2(plane.point([0,0,-17]).xy[1],plane.point([0,0,-17]).xy[0])
 const side=(r:number,z0:number,z1:number,a:number,b:number,c:string)=>
    fill(path([...arc(r,z0,tangent+a,tangent+b,12),...arc(r,z1,tangent+b,tangent+a,12)]),c,1.6)
 let art=ring(47,-20,dark,2.8)+side(47,-20,0,-1.57,1.57,'url(#steel)')
 art+=side(48,-19,-14,-1.55,1.55,rim)+side(48,-15,-2,.14,.77,'#a25938')
 art+=ring(50,0,dark,2.25)+ring(46.8,0,rim)+ring(41,0,'#432032')+ring(37.1,0,'url(#iris)',1.3,'#f99f45')
 for(let i=0;i<12;i++){
   const t=i*Math.PI/6
   if(i%3)art+=line('M'+at(p(45.7,t))+'L'+at(p(41.2,t)),1.98,ink)
   else art+=fill(path([p(48,t),p(43.2,t+.066),p(38,t),p(43.2,t-.066)]),gold,1.51)
 }
 art+=ring(30,0,dark,1.45,'#ed9940')
 for(let i=0;i<6;i++){
   const a=angle+i*Math.PI/3
   const q=(r:number,t:number)=>at(p(r,a+t))
   art+=fill('M'+q(7,-.31)+'C'+q(21,-.57)+' '+q(29,-.15)+' '+q(28,0)+'Q'+q(22,.56)+' '+q(7,.26)+'Z',i%2?'url(#lake)':rim,1.49)
   if(detail>.72)art+=line('M'+q(15,-.21)+'Q'+q(23,-.2)+' '+q(25,.023),1.7,gloss)
 }
 art+=ring(16.8,0,dark,1.4)+ring(13.5,0,'url(#fire)',1.83)
 art+=fx(line('M'+arc(45,0,-2.72,-1.41,8).map(at).join('L'),2.72,gloss))
 if(Math.hypot(...shaft)>.001)throw Error('Off-centre escapement')
 return art
}
export function pilotLight(){
 const gem=group('heart-spark',star([0,0],26,'#ffcf49')+star([0,0],17,gloss,.5))
 const halo=group('heartfire',fx(spot([0,0],64,'url(#heartlight)',0,'',64,alpha(.69))+star([0,0],19,'#ffffd5')))
 return gem+halo
}
