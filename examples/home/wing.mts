import {section,type SolidRule} from '../../src/motion/acting/solid.ts'
import {type Pt,ink,gloss,brass,gold,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx,trans,turn,mul,diff,polar} from './pen.mts'
import {glint,rivet,glass} from './copper.mts'
const far='#10233b',rim='#6ff4de',lake='url(#lake)',teal='url(#enamel)',wing='url(#feather)',amber='url(#gilt)'
/** The bend of a primary is in its own frame. Its leading edge takes
 * the load. The tip and the paler underside turn over on recovery. */
function vane(a:Pt,b:Pt,w:number,bend:number,c:string,trim:string,light:boolean,lite=false){
 const [x,y]=diff(b,a),d=Math.hypot(x,y)||1
 const p=(t:number,v:number)=>{const h=4*t*(1-t)*bend+w*v;return offset(mix(a,b,t),-y*h/d,x*h/d)}
 const q=(t:number,v:number)=>at(p(t,v))
 let art=fill('M'+q(0,-.16)+'C'+q(.36,-.99)+' '+q(.61,-.23)+' '+q(1,0)+'C'+q(.77,.57)+' '+q(.62,.8)+' '+q(.33,.62)+'Q'+q(.02,.64)+' '+q(0,-.16)+'Z',c,1.88,far)
 art+=fill('M'+q(.55,.05)+'Q'+q(.74,.21)+' '+q(1,0)+'Q'+q(.88,.28)+' '+q(.74,.38)+'Q'+q(.78,.25)+' '+q(.55,.05)+'Z',trim)
 if(!lite)art+=fx(line('M'+q(.12,-.02)+'Q'+q(.47,.07)+' '+q(.82,.01),light?1.54:1.1,light?rim:'#c5955e'))
 return art
}
export function rudder(open=0,detail=1,rule?:SolidRule,yaw=0){
 let art=''
 const plane=rule?section({yaw,pitch:7+open*.58,distance:662},rule):null
 const order=plane?.order([4,3,2,1,0],i=>[14,(i-2)*3,7*(i-2)])??[4,3,2,1,0]
 for(const i of order){
  const l=[146,179,190,161,121][i]
  const root:Pt=[-17,i*3-4]
  const angle=(i-2)*(9.8+open*.92)+7
  const tip=offset(root,...turn([l,12],angle))
  const end=plane?.point([...tip,(i-2)*16]).xy??tip
  const start=plane?.point([...root,(i-2)*7]).xy??root
  const k=plane?.point([(tip[0]+root[0])*.5,tip[1]*.5,(i-2)*12]).k??1
  art+=vane(start,end,(23-i*.75)*k,(22-i*4.42)*k,i%2?teal:lake,i%2?'#ffe682':amber,true,detail<.68)
 }
 return art+fill('M-5 -28Q57 -26 97 -4Q43 23 24 19L3 31L-27 21Z',lake,2.2)
}
export function folded(detail=1,closing?:{tips:Pt[],wrist:Pt,q:number}){
 const feathers=[[[12,12],[163,82],25,32],[[36,1],[180,59],29,27],[[29,-12],[173,37],28,16],[[40,-18],[166,7],26,18]] as const
 let art=''
 for(const [j,[a,b,w,k]] of feathers.entries()){
    const root:Pt=closing?mix(offset(closing.wrist,-14,0),[...a],closing.q):[...a]
    const tip:Pt=closing?mix(closing.tips[8-j*2],[...b],closing.q):[...b]
    art+=vane(root,tip,w,closing?k*closing.q:k,art?lake:teal,amber,true)
 }
 const plumage=art
 art=''
 art+=fill('M-32 1C-24 -50 47 -61 84 -32Q115 -7 144 -7L123 5L133 9Q92 43 49 34L55 41C6 44 -33 27 -32 1Z',wing,2.81)
 art+=fill('M-13 15Q18 11 39 3Q79 -4 118 6Q88 12 81 16Q64 29 46 24L52 32Q22 43 -13 15Z',lake,1.9)
 art+=fill('M-13 22C24 36 57 2 97 11Q61 17 51 29L49 25Q35 43 -13 22Z',glint)
 art+=fx(weight([[-21,-17],[-2,-35],[34,-43],[73,-35],[114,-13]],3.5,gloss))
 if(detail>.71)for(let i=0;i<4;i++)art+=line('M'+at([38+i*16,-23+i*i*1.3])+'q8 7 8 13',2.15,'#b5f7da')
 if(closing){
   const s=1-closing.q
   art=group('',art,trans([0,0],-s*17,1-s*.33,1-s*.34))
 }
 return plumage+art+rivet([0,0],22.3,true)+fx(star([-6,-4],8.1))
}
export function flightWing(phase:number,near:boolean,fold=0,detail=1){
 const a=phase*Math.PI/6+(near?0:.27),up=Math.cos(a),wind=Math.sin(a),s=near?1:-1
 const bearing=up*1.34-.053
 // Rotate a rigid span around the shoulder. Draw the depth component
 // foreshortened. The wrist flexes on the return beat.
 const project=(len:number,r:number,yaw:number):Pt=>{
    const d=len*Math.cos(r)
    return [d*Math.sin(yaw)*s+len*.12,-len*Math.sin(r)+d*.12*Math.cos(yaw)*s]
 }
 const root:Pt=[0,0],elbow=project(79,bearing+.19,.41+.23*wind)
 const joint=offset(elbow,...project(93,1.19*Math.cos(a-.38)-.16,.44+.32*wind))
 const wrist=mix(joint,[62,-3],fold)
 const hinge=mix(elbow,[28,-22],fold)
 const tips=span(8,t=>{
   const lag=1.32*Math.cos(a-.64-.21*t)
   const feather=project(169-94*t*t,lag,.16+.23*wind)
   const end=offset(wrist,feather[0]+156*t-20,feather[1]+34*t)
   return mix(end,[157+27*t,5+t*66],fold)
 })
 // The small feathers tuck under the four primaries. Roll the
 // cover over the wrist before changing to the rest exposure.
 if(fold>=.9999)return {art:near?folded(detail):'',elbow:hinge,wrist,tips}
 if(near&&fold>.59){
    const q=smooth((fold-.59)/.41)
    return {art:folded(detail,{tips,wrist,q}),elbow:hinge,wrist,tips}
 }
 // Keep the silhouette filled, including the instant the wing is edge-on.
 let art=fill('M0 0L'+at(hinge)+'L'+at(wrist)+' '+tips.map((p,i)=>at(mix(wrist,p,.72))).join(' ')+'L'+at(offset(hinge,27,30))+'Z',near?lake:far,2.2)
 for(let i=8;i>=0;i--){
   const u=i/8
   const start=offset(mix(wrist,hinge,smooth(.74*u)),u*42-16,u*12-4)
   const trim=i%3===2?amber:wing
   art+=vane(start,tips[i],(25+8*u)*(1-.36*fold),up*(6+u*7)-wind*6,near&&i%2?teal:lake,trim,near,detail<.7)
 }
 for(let i=4;i>=0;i--){
    const end=mix(wrist,tips[2*i],.43+.13*i/4)
    const start=mix(root,hinge,.62-.14*i)
    art+=vane(start,end,28+i*2,up*5,near?wing:lake,i%2?amber:glass,near,true)
 }
 const knuckle=mix(wrist,tips[1],.24)
 const jointCap=mix(hinge,knuckle,.49)
 const leading=weight([offset(root,-3,-1),offset(hinge,-7,-9),jointCap,offset(wrist,3,0),knuckle],t=>2+59*(1-t**3),ink)
 art+=leading+weight([root,offset(hinge,-7,-9),jointCap,offset(wrist,3,0),knuckle],t=>.6+55*(1-t**3),glint)
 art+=weight([root,offset(hinge,-3,-5),jointCap,offset(wrist,7,2),knuckle],t=>.6+45*(1-t**2),near?teal:lake)
 art+=rivet(wrist,10.2,false)
 art+=fx(weight([offset(root,-12,-4),offset(hinge,-24,-8),offset(wrist,-7,-4)],2.73,gloss))
 return {art:art+rivet([0,0],22.3,true),elbow:hinge,wrist,tips}
}
