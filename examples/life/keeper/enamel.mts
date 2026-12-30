import {curve,mask,sample,path,stroke,group,remap,at,mark,round,oval,ink,night,deep,gold,pearl,azure,milk,repeat,
  pin,seat,op,jewel,lightBlue,rotate,star,wheel,stream,pt,clamp} from './paper.mts'
import {type Whale,hull,mouth,throat} from './hull.mts'
import {dial} from './clock.mts'
import {openEye} from './wake.mts'
import {fins,flukes,stem} from './fins.mts'
import {vent} from '../../../src/construction/keeper/leviathan.ts'

function paint(w:Whale,detail=false){
 const {t,v,day,awake}=w
 const {d,head}=hull(w)
 const c=op('#71dcf3','#ffee9f',day),r=stream(3818)
 const surface=(x:number,y:number)=>{
   const profile=clamp(1-((x-184)/499)**2)*clamp(1-((y+4)/218)**2)
   const z=164*Math.sqrt(profile)
   return v.pt([x,y,z])
 }
 const h=at(surface),s=mark(surface)
 const strip=path(d,'@enamel')
  +h('M-340 -78C-20 -40 132 -97 345 -72 Q591 -77 700 -6L706 135L-390 66Z','#1d3b64')
  +h('M-330 -48 Q-175 -37 -103 -79 C-48 -120 140 -96 210 -77 C316 -42 436 -42 527 -65 Q605 -75 680 -22 C667 27 503 92 347 75 Q-100 39 -357 114Z','@india')
  +h('M-330 -80 C-171 -125 -142 -86 -43 -130 C101 -155 200 -133 284 -107 Q332 -86 394 -96 Q602 -113 680 -29 Q610 -101 467 -73 C390 -51 335 -56 245 -72 Q54 -116 -56 -59 Q-181 -6 -340 -36Z','@spar')
  +h('M-305 -82 Q-150 -140 -117 -110Q-76 -92 -22 -115L60 -94Q-23 -110 -62 -74Q-183 -42 -228 -59Z','#377bb2')
  +h('M248 -119 C364 -58 419 -126 564 -90 Q528 -92 486 -83 C404 -64 299 -47 248 -119Z','#27899b')
  +h('M197 -103 Q293 -61 345 -64 Q444 -66 474 -76 Q290 -26 197 -103Z',azure)
  +h('M284 -117 C370 -72 398 -123 509 -100 C475 -120 409 -127 356 -130 Q299 -135 284 -117Z','#61cac2')
 const stars=repeat(306,i=>{
    const x=r()*973-311,y=-153+280*r(),size=.47+r()**4*2.15
    const [u,z]=surface(x,y)
    const a=(.29+r()*.69)*(.793+.173*Math.sin(t*.071+i))
    return i%27?round(u,z,size,i%4?lightBlue:milk,undefined,0,a):star(u,z,size*6.1,i%2?milk:c,a)
 })
 const spears=h('M-311 12Q-159 -15 -102 -61Q157 -74 204 -23Q313 -40 390 -23Q317 -6 298 8L280 27Q266 6 249 1Q207 -5 201 55L-32 94Q-226 72 -311 12Z','#16335a')
   +s('M-264 17Q-140 -33 -26 -55L214 -33Q313 -38 381 -21',gold,1.16)
   +h('M-304 -39Q-217 -38 -127 -65Q-207 -35 -226 -14Q-270 -33 -304 -24Z',gold,night,.8)
   +h('M-281 -27 Q-201 -2 -122 -44 Q-166 -1 -267 -8Z',azure)
   +h('M205 -32 Q252 -65 304 -29 Q254 -42 209 -7Z',gold)
   +h('M185 42Q264 -24 364 -4Q294 -2 244 39L215 77Z','@spar',night,1.31)
   +s('M199 48 Q284 -18 352 -6',c,4.13)
 const shells=[-238,-178,-116,192,247,554,592].map((x,i)=>{
    const u=x<0?1:-1,k=x<-60?119:89
    const y=i<5?-144:-112
    const a=(z:number)=>curve(sample(20,f=>surface(x+z-u*(32*Math.sin(f*3.38)-22*f),y+2*k*f)))
    if(i>4)return s('M'+pt(x,-97)+'Q'+pt(x+52,-51)+' '+pt(x+36,0),c,1.1,.35)

    return stroke(a(0),night,5.72,.36)+stroke(a(0),gold,1.23)+stroke(a(-4),deep,1.92,.681)
     +repeat(4,j=>pin(...surface(x-u*(32*Math.sin(j*.633+.66)-22*(j*.187+.201)),y+(.2+.187*j)*2*k),2.28,false,36))
 }).join('')
 const jaw=mask('jaw',remap(throat,surface),h(throat,'@belly')
    +h('M-357 92Q170 77 294 161 Q451 211 674 24L657 234L-341 250Z','#393968',undefined,0,.519)
    +repeat(14,i=>{
      const x=654-i*16.57,y=i<10?22:39,k=i/13
      const line='M'+pt(x,y)+' C'+pt(x-23,81+k*33)+' '+pt(622-k*311,169+k*13)+' '+pt(410-k*620,233-k*k*43)
      return s(line,'#354365',3.66,.821)+s(line,lightBlue,1.12,.641)
    })+s('M-307 91 C-120 102 214 99 315 135 C404 174 560 133 670 37',pearl,14,.42))
 const brows=h('M250 -48Q326 -7 405 -47 Q450 -74 488 -46 Q512 -36 567 -64Q608 -68 659 -42Q616 -53 566 -35Q502 -11 473 -26Q449 -49 408 -31Q347 -2 250 -48Z',gold,ink,1.52)
   +h('M264 -51Q335 -36 397 -55Q343 -29 264 -51Z',c)
   +s('M355 -43 Q451 -85 493 -53 Q518 -37 576 -62',pearl,1.762)
   +h('M480 24 Q561 25 589 -14 Q631 -62 665 -43 Q635 -49 597 -8 Q557 36 480 33Z','@spar')
   +s('M480 35 Q568 42 601 -5 Q633 -47 666 -42',c,1.99)
   +repeat(7,i=>round(...surface(505+16*i,14-i*i*.916),i===0?2.7:4.139-i*.327,op(azure,milk,awake),night,.95))
   +repeat(9,i=>pin(...surface(511+19*i,-110+Math.pow(i,2)*.918),2.646,i%3===0))
   +repeat(8,i=>{
     const [x,y]=surface(539+17*i,-71+i*i*.63)
     return star(x,y,3+3.21*Math.sin(i*.471),milk,.791)
   })
 const collar=h('M-353 -101 Q-306 -63 -319 -12 Q-332 64 -351 88 L-292 115 Q-248 -21 -292 -130 Z','@india',ink,2.13)
   +h('M-314 -102 Q-268 -24 -315 97 L-300 104 Q-252 -20 -300 -119 Z',gold,night,1.74)
   +s('M-299 -114 Q-254 -18 -302 105',milk,1.47)+s('M-316 -88 Q-274 -40 -324 98',azure,1.75)
   +h('M-318 11 Q-266 -53 -164 -19 Q-253 -17 -269 14 Q-304 42 -318 11Z','@copper',ink,2.56)
   +h('M-303 4 Q-270 -33 -215 -21 Q-276 -18 -304 26Z',gold,night,1)
   +jewel(...surface(-296,11),14.3,awake)
   +repeat(7,i=>pin(...surface(-305+i*5,-75+i*27),2.93))
 const seams=h('M671 -7C595 73 480 81 396 62 Q356 61 321 85Q361 52 393 52 Q529 72 671 -7Z',night)
   +s(mouth,night,8.7)+s(mouth,gold,3.17)+s(mouth,milk,.811)
   +s('M389 55Q355 61 311 74Q185 111 128 95',gold,2.41)
   +s('M389 47 Q369 51 344 59',c,1.34)
   +h('M477 68Q540 73 604 44Q555 76 477 74Z',pearl)
   +path(head,'none',azure,6.94,.547)+path(head,'none',milk,2.278,.98)
 // The extreme crop lies within the body silhouette. The jaw
 // and face share the exact paths used for the wide shot.
 if(detail)return group('temple',strip+spears+stars+shells+h(throat,'@belly')+brows+seams)
 return group('hull',mask('enamel-body',d,strip+spears+stars+shells+jaw+brows+collar+seams)+path(head,'none',night,2.76))
}
export function lacquer(w:Whale){
 const {v,awake:a}=w
 const rings=[-1,1].map((_,i)=>{
   const x=i===0?-143:222
   return seat(v,[x,-60-i*6,124],round(0,0,28,'@polish',ink,2.45)
   +wheel(25,22,7,22-i*12+w.t*(i?-.253:.176)*a,gold,deep,1.22)
   +jewel(0,0,11,a)+repeat(6,j=>rotate(j*60,round(0,-22.36,1.125,milk))))
 }).join('')
 const blower=seat(v,vent,oval(0,-1,36,10.5,'@edge',1,deep,2)+oval(0,-5,28.22,6.846,'@well',1,gold,2)
   +oval(0,-5,23.972,4.318,azure,a)+oval(0,-4,49,13,'@bloom',a*.56),'vent')
 return paint(w)+rings+blower+dial(w)+openEye(w)+fins(w,1)
}
export const whole=(w:Whale,city='')=>fins(w,-1)+flukes(w)+stem(w)+city+lacquer(w)
// At the close lens the city, clock and both fins are outside the
// frame. Exclude them before the renderer allocates any clip surfaces.
export const lidPlate=(w:Whale)=>paint(w,true)+openEye(w)
