import type {Expression} from './cast.mts'
import {type Pt, ink,gloss,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx,trans,turn,mul,diff,midnight} from './pen.mts'
const shine='url(#hairlight)'
const cool='url(#violet)'
export function crown(e:Expression){
 const sway=(e.yaw-41)*.96
 let art=fill('M-134 76C-156 90 -196 65 -175 42Q-201 53 -213 23C-267 -15 -275 -82 -257 -128C-280 -157 -217 -288 -131 -306C-64 -355 -3 -341 41 -330C92 -344 173 -310 205 -272C254 -245 275 -133 249 -81L188 41L136 13L91 55L-23 103Q-88 135 -134 76Z',midnight,3.35)
 art+=fill('M-251 -141Q-251 -264 -115 -307Q-43 -354 67 -318Q34 -324 -49 -300Q-191 -239 -210 -126Q-236 -91 -233 -44Z',shine)
 art+=fill('M-232 -187Q-182 -277 -96 -299Q-175 -260 -185 -202Q-204 -136 -242 -98Z',cool)
 art+=fx(fill('M-233 -143Q-186 -259 -92 -286Q-133 -254 -166 -218L-159 -221Q-175 -193 -213 -146Z',shine))
 art+=fill('M-210 -79C-216 -22 -168 27 -136 -25Q-147 16 -172 22Q-181 56 -133 28C-157 84 -204 48 -197 29C-219 11 -238 -29 -210 -79Z',midnight,2)
 art+=fill('M-164 17C-200 26 -158 110 -112 54C-138 102 -76 117 -58 77Q-11 76 14 22L49 80Q-6 103 -57 95C-69 117 -143 131 -145 77Q-195 63 -164 17',cool,2.67)
 art+=weight([[-205,-16],[-167,24],[-146,39],[-145,78],[-111,103]],4,'#0e1125')
 art+=line('M-253 -113Q-264 -219 -144 -291M-223 -245Q-206 -272 -171 -279M-147 -304Q-99 -340 -43 -333M-48 -337Q38 -350 101 -317M-232 10Q-249 -3 -245 -31',2.13)
 art+=fx(weight([[-231,-219],[-178,-276],[-114,-305],[-82,-324]],2.7,'#f69267'))
 return group('',art,trans([sway,-4+e.pitch*.48]))
}
export function puff(e:Expression,spread=0){
 const turns=e.yaw-36
 const C=(a:number,b:number):Pt=>[a+turns*(.53+b/187),b+spread*a/100]
 let art=fill('M4 137C-37 169 -72 130 -79 117C-143 130 -169 88 -165 57C-213 46 -206 -47 -178 -72Q-176 -137 -121 -129Q-104 -178 -52 -151C-22 -189 42 -178 52 -130Q114 -152 129 -87Q178 -53 135 -6Q169 34 125 59C133 127 72 162 4 137Z',cool,3.2)
 const knots=[[-106,48,78,153],[-138,-35,64,-134],[-86,-78,57,-18],[-87,95,38,10],[-18,-110,74,5],[-22,20,99,124],[48,75,60,-15],[85,-51,66,170]]
 for(const [x,y,k,a] of knots){
   let h=fill('M-63 4C-66 -78 44 -84 51 -29C42 -44 19 -40 9 -28Q32 -41 47 -23C92 30 20 96 -44 49Q-70 31 -63 4Z',midnight)
   h+=weight([[-59,8],[-54,-27],[-29,-56],[12,-59],[38,-43]],4.4,'#121327')
   h+=fx(fill('M-55 -18C-50 -63 27 -84 50 -34Q23 -46 6 -30L10 -36Q-27 -18 -32 8Q-35 -9 -55 -18Z',shine))
   h+=line('M39 -25C4 -42 2 -6 -9 -3Q-29 17 -42 -3M-46 -23Q-20 -52 15 -44',2.25,'#21132b')
   art+=group('',h,trans(C(x,y),a+spread*.8,k/65))
 }
 art+=fill('M-2 -146Q49 -112 61 18C64 65 30 123 3 143Q50 140 80 91Q109 32 94 -47Q79 -124 40 -147Z','url(#ruby)',3)
 art+=fx(weight([[12,-140],[49,-101],[68,-19],[65,60],[30,126]],4.55,'#ff9d3f'))
 art+=line('M-181 -36Q-205 -72 -168 -110Q-139 -126 -130 -101C-115 -136 -157 -151 -161 -124M-140 -118C-123 -153 -67 -157 -63 -124M-20 -164C-12 -216 53 -208 34 -180M-12 139Q-50 161 -77 132M-134 100C-180 140 -211 65 -187 56',1.75)
 return art
}
export function ribbons(root:number,tip:number,breeze=0){
 let art=''
 for(const j of [1,0]){
   const end=offset(turn([-302+j*65,69+j*48],tip*.16),0,breeze*1.87+tip*.68)
   const centers:Pt[]=[[8,10],[-38,19+j*16],[-79,48+j*14+breeze*.25],[-133,67+j*11+root*.56],[-173,66+j*24+root*.52+breeze*.57],[-208,60+j*39+tip*.48+breeze],end]
   if(j)centers.splice(5,1)
   const profile=(th:number)=>centers.map(([x,y],i)=>[x,y+th*(17+6*Math.cos(i*1.25))*(j?.76:1)] as Pt)
   const a=profile(-1),b=profile(1)
   art+=fill(spline(a)+'L'+at(offset(end,32,j?-6:5))+spline([...b].reverse(),1,'L')+'Z',j?'url(#ruby)':'url(#satin)',2.4)
   art+=weight(profile(-.65).slice(0,-1),3.6,'#ffa946')
   art+=fx(weight(profile(-.09).slice(2),3.5,'#97313e'))
   art+=line(spline([offset(a[3],10,0),offset(b[3],0,-2)]),5,'#f9b048')
 }
 return art
}
