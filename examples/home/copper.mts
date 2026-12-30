/** Turned brass, stones and glass. Local drawing coordinates are pixels. */
import {type Pt,ink,brass,gloss,gold,group,trans,spot,fill,line,fx,star,span,n,at,offset,polar,weight} from './pen.mts'
import {type V,add,mul} from '../../src/construction/space.ts'
import type {oru,Expression} from './cast.mts'
export const glint='url(#gilt)',dark='url(#steel)',leather='url(#bronze)',glass='url(#seaGlass)'
export function rivet(pos:Pt,r:number,gem=false,angle=-28){
 const plate=spot([0,0],10,glint,1.75)+spot([0,.3],7,dark,.91)
 const stone=gem?spot([0,0],6.55,glass)+fx(spot([-2,-3],1.9,gloss)+star([2,1],2.5)):spot([0,0],5.3,'url(#amber)')+line('M-5 0H5',1.97)+line('M-3 -1H4',.75,gloss)
 return group('',plate+stone,trans(pos,angle,r/10))
}
export function pendant(){
 const hoop=line('M-4 2C-20 14 -6 34 2 24Q14 13 6 4',9)+line('M-4 2C-20 14 -6 34 2 24Q14 13 6 4',5.6,brass)
 const jewel=fill('M0 17L24 51L0 96L-25 54Z',glint,2.65)+fill('M0 28L17 52L0 82L-18 54Z',ink,1.63)+fill('M0 32L13 53L0 76L-14 53Z',glass)
 return hoop+jewel+fx(fill('M0 32L-6 53L0 76L-14 53Z','#22718e')+fill('M0 32L6 53L13 53Z','#918759')+star([0,54],14,gloss,.55)+line('M-1 22L-21 53L-11 70',1.82,gloss))+spot([0,95],3.8,brass,1.5)+rivet([0,0],12.2,true)
}
function plane(r:ReturnType<typeof oru>,s:number,z:number){
 const t=s*.32,h=s*.181
 const c:V=[h+z*Math.sin(t),.299,.338+z*Math.cos(t)]
 const dx:V=[Math.cos(t),0,-Math.sin(t)],dy:V=[0,-1,0]
 const p=(x=0,y=0)=>r.project(add(add(c,mul(dx,x/501)),mul(dy,y/501)))
 const a=p(),b=p(70,0),d=p(0,70)
 // Tangents of the local lens plane. Its normal turns with the skull.
 const M=[(b[0]-a[0])/70,(b[1]-a[1])/70,(d[0]-a[0])/70,(d[1]-a[1])/70,...a]
 return {p,tr:'matrix('+M.map(m=>+m.toFixed(4)).join(' ')+')',center:a}
}
function eyepiece(r:ReturnType<typeof oru>,s:number,e:Expression){
 const lip=plane(r,s,.026),seat=plane(r,s,-.033)
 const body=span(5,t=>plane(r,s,-.033+.059*t)).map((q,i)=>group('',spot([0,0],73,i===0?ink:dark,i===0?5:0),q.tr)).join('')
 let ring=spot([0,0],74.5,glint,3.8)+spot([0,0],69,ink,1.1)+spot([0,0],64.4,'url(#amber)',2.6,'#843239')+spot([0,0],59.4,glass,4.2)
 const slide=(e.yaw-40)*.58+e.pitch*.34
 let light=fill('M-58 -5C-53 -40 -21 -62 15 -54Q36 -50 46 -34Q3 -47 -58 10Z','#ffffe8',0,ink,' opacity=".32"')
 light+=fill('M-55 18Q-18 -15 56 -11C-13 4 -14 18 -43 38Z','#72e4e3',0,ink,' opacity=".36"')
 light+=fill('M-43 -28Q-22 -54 14 -50Q-16 -46 -43 -20Z','#befff5')
 light+=line('M-48 -32Q-25 -64 14 -56',2.6,'#faffce')
 light+=spot([-31+slide,-35],7.24,'#fffdeb',0,'',4.37)+spot([-21+slide,-40],2.9,'#fffdce')
 light+=fill('M-19 52Q39 48 55 -11C57 32 24 63 -19 52Z','#fff579')+weight([[-57,-46],[-23,-70],[13,-72],[46,-57]],3.2,gloss)
 ring+=fx(light)
 if(e.detail>.86){
   for(let i=0;i<6;i++)ring+=spot(polar(i*Math.PI/3+.27,66.3),1.56,gloss)
 }
 let mount=''
 if(s===-1)mount=fill('M-110 -25L-68 -21Q-58 -6 -68 24L-105 22L-112 7Z',glint,2.8)+fill('M-108 -11L-68 -13L-68 13L-109 10Z',ink)+rivet([-84,-1],12.4)
 return {...lip,art:body+group('',ring+mount,lip.tr),seat}
}
export function goggles(r:ReturnType<typeof oru>,e:Expression){
 const near=eyepiece(r,-1,e),far=eyepiece(r,1,e)
 const p=near.p(-94,0),q:Pt=[-221,-134+.45*e.pitch]
 const length=Math.hypot(q[0]-p[0],q[1]-p[1])
 const ang=Math.atan2(p[1]-q[1],p[0]-q[0])*180/Math.PI
 let band=fill('M-5 36Q-14 8 5 -21C43 -34 164 -36 234 -27L233 21Q109 15 -5 36Z',leather,3.2)
 band+=line('M5 -18Q63 -34 208 -26M-1 31Q84 15 210 18',2.6,'#ffad47')
 band+=line('M16 -6Q113 -21 213 -14',1.4,'#ff9a45',' stroke-dasharray="4 5"')
 for(const x of [128,146,164,182])band+=spot([x,2],3.72,'#261931',1.3,'#ea8e41')
 band+=fill('M50 -30L77 -32L71 26L47 30Z',gold,2.6)+fill('M61 -28L70 -26L65 24L55 25Z','#81352e')+line('M53 -26L51 26',2.3,gloss)
 band+=fill('M4 -27Q-2 11 10 20Q12 32 2 50Q-31 2 4 -27Z','url(#violet)')+fx(weight([[-14,13],[-8,-15],[6,-31],[22,-32]],2.7,'#ab5158'))
 const strap=group('',band,trans(q,ang,length/207,1))
 const a=near.p(66,-3),b=far.p(-64,-3)
 const point:Pt=[(a[0]+b[0])/2,Math.min(a[1],b[1])-25]
 const bridge='M'+at(a)+'Q'+at(point)+' '+at(b)
 const join=line(bridge,23)+line(bridge,17,glint)+line('M'+at(offset(a,0,-3))+'Q'+at(offset(point,0,-5))+' '+at(offset(b,0,-3)),2.6,gloss)
 return {art:strap+far.art+join+near.art,near:near.center,far:far.center}
}
