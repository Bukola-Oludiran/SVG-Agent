/** Oru's uniform, fitted from the jaw to the far shoulder. */
import {type Pt,ink,brass,gloss,gold,group,trans,spot,fill,line,fx,star,span,n,at,offset,polar,weight,spline,alpha} from './pen.mts'
import {glint,dark,leather,glass,rivet} from './copper.mts'
export const red='url(#ruby)',night='url(#indigo)',orange='url(#amber)',jet='#16132c'
function badge(){
 let face=spot([0,0],68,glint,4)+spot([0,0],60,jet,2.1,'#822c34')+spot([0,0],53,night,1.55,'#f48e37')
 for(let i=0;i<24;i++){
    let a=i*Math.PI/12
    face+=i%6?line('M'+at(polar(a,48))+'L'+at(polar(a,i%3?44:39)),i%3?1.7:2.2,'#ffc157'):spot(polar(a,45),3.4,gloss)
 }
 face+=star([0,0],39,glint,.94)+group('',star([0,0],29,'#ffba41',.96),'rotate(45)')+spot([0,0],18,orange,2)+rivet([0,0],13,true)
 return face
}
export function coat(){
 let far=fill('M-104 169Q1 115 100 146C186 118 206 172 252 234C326 260 331 329 356 417L296 659L-233 622L-216 372Q-232 254 -104 169Z',night,4.8)
 far+=fill('M55 203L144 146L225 223L203 273L196 455L66 429Z','#fcce79',2.7)
 far+=fill('M140 159L179 186L196 224L150 267L111 217Z','#fff3bc',2.72)
 far+=fill('M165 184Q222 220 214 266L159 333L137 270Z','#dc653e')
 far+=fill('M143 142Q228 125 241 187L230 219L281 240L240 314L223 481L185 409L199 259L180 201Z',red,4)
 far+=line('M156 147Q224 147 232 187L218 221L271 244L232 316L226 376',5.4,glint)
 far+=line('M239 223L256 231M265 268L252 290M218 234L231 240',2.85,gloss)
 far+=fill('M150 260C223 295 238 354 227 478H138L136 281Z',jet,2.8)
 far+=line('M165 274Q215 334 212 446',8,glint)
 // Neck muscles tuck into the collar. The back seam sits behind the hair.
 const neck=fill('M-69 13Q-47 109 -99 207L31 271L148 232Q112 175 112 67L82 26Z','url(#neck)',2.82)+fill('M104 132Q102 191 137 221Q73 208 18 168L-19 62L75 60Z','#4c2034')+fx(weight([[91,151],[108,188],[139,219]],4.6,'#fa7a3a'))
 return far+neck
}
export function mantle(){
 let s=fill('M-127 129Q-98 142 -38 164Q35 180 88 165C121 181 137 274 162 304L217 326L204 407L276 539L-253 647Q-312 274 -157 222L-133 210Z',red,4.2)
 s+=fill('M-124 139Q-49 180 88 168L102 193Q-6 214 -127 167Z',glint,2.6)
 s+=line('M-116 146Q-46 184 66 174M-32 192L4 194',2.48,gloss)
 s+=fill('M-131 195Q-51 233 82 212L104 227L147 326L204 360L185 444L-22 376L-169 229Z','#a11932')
 s+=fill('M-143 200C-57 255 67 231 123 260L151 301L95 275L41 282L-145 226Z','#5a1632')
 s+=weight([[-134,189],[-67,215],[18,222],[90,215]],4.3,'#ff7441')
 s+=fill('M88 173Q124 219 147 281L189 317L174 361L203 386L181 449L148 420L156 346L110 298Q99 221 88 173Z',night,3.2)
 s+=line('M96 184Q127 233 136 288L178 320L162 363L190 391L170 453',6.48,brass)
 s+=rivet([110,239],14,true)
 const cap='M-278 461Q-288 324 -222 261C-156 200 -58 205 2 249C51 285 78 367 77 460L12 562L-249 558Z'
 s+=fill(cap,red,4.45)
 s+=fill('M-263 341Q-230 228 -131 230C-49 233 7 282 30 376Q-7 279 -115 261Q-187 236 -263 341Z',orange,1.75)
 s+=fill('M-268 435Q-236 274 -114 274Q-27 274 25 381L32 449Z','url(#satin)',3)
 s+=fill('M-268 405Q-201 287 -132 301Q-196 312 -232 396L-231 352Z','#ad1833')
 s+=weight([[-222,310],[-162,270],[-72,269],[-9,309],[28,384]],3.8,'#ffe185')
 s+=weight([[-182,236],[-126,220],[-62,230],[-1,263],[41,318]],4.45,'#ff9950')
 s+=group('',badge(),trans([-93,352],-12,1.01,1.12))
 s+=fx(line('M-227 263Q-158 197 -66 230M-154 264L-135 262M9 315Q31 340 37 363',2.9,'#ffb44f'))
 return s
}
export function sleeve(){
 let s=fill('M-363 196Q-301 132 -220 80L-142 24L-112 -4L-49 -26L2 -21L44 66Q1 111 -43 152L-114 221L-156 295L-202 325L-369 491Z',red,4.2)
 s+=fill('M-283 147L-225 86L-124 5L-104 40L-212 110Z',orange)
 s+=fill('M-185 44Q-169 14 -134 2L-113 -15L-75 -42L39 77Q-6 122 -43 136L-72 154Q-68 181 -87 198L-103 215Q-188 138 -185 44Z','url(#muslin)',3.2)
 s+=fill('M-175 65Q-127 40 -122 11Q-127 82 -157 95L-139 98L-154 101Z','#ce593e')
 s+=fill('M-116 172L-108 140Q-87 161 -68 129L-66 161L-94 200Z','#87314a')
 s+=line('M-170 89Q-143 75 -141 60M-86 169Q-66 170 -46 136',2,'#a94141')
 s+=fill('M-136 3Q-114 -21 -66 -47Q-55 20 25 89L-44 143Q-123 76 -136 3Z',night,3.3)
 s+=line('M-127 -2Q-113 66 -37 133M-119 -9Q-97 65 -31 125',4.3,glint)
 s+=line('M-112 1Q-99 59 -30 116',2.28,'#f1a449',' stroke-dasharray="5 6"')
 return s
}
export function gloveArt(){
 const palm=fill('M-33 -39Q26 -53 69 -92L119 -101L149 -79L162 2Q151 54 85 67L3 67Z',night,3)
 const thumb=group('thumb',fill('M42 -58Q54 -77 80 -89Q117 -130 140 -128C166 -127 158 -106 145 -97L123 -79L102 -45Z',leather,2.9)+fill('M69 -65L106 -114Q128 -114 135 -91L111 -53Z',night,2.2)+weight([[105,-112],[121,-109],[134,-96]],4.33,glint)+line('M117 -119Q143 -136 150 -117',2.4,'#ffb65c'))
 // This is the only extensible part under the brass toes. The pivot lies
 // on the upper seam. The finger's armour has a separate attachment.
 const pad=group('pad',fill('M62 -67C100 -104 121 -95 176 -95L223 -95Q299 -95 296 -72Q296 -49 246 -48L143 -43L70 -32Z',night,3.35)+
  fill('M88 -78Q106 -98 151 -94L238 -94Q279 -92 292 -77L258 -80Q179 -77 86 -61Z',leather,1.84)+
  fill('M109 -89Q140 -96 163 -93L231 -93L272 -88L235 -86L145 -85Z',brass)+
  line('M133 -77Q202 -69 252 -76',1.9,'#fc9863',' stroke-dasharray="5 6"')+
  fill('M232 -93L241 -93Q239 -73 253 -49L238 -49Q226 -66 232 -93Z',glint,1.76)+
  weight([[185,-51],[238,-53],[282,-57]],2.77,'#a45242')+fx(line('M243 -91Q274 -92 287 -80M160 -92H211',2.62,gloss)))
 let fingers=''
 for(const i of [2,1,0]){
   const [x,y,k,a]=[[172,-26,1,-8],[154,6,.994,-16],[135,34,.86,-18]][i]
   const finger=fill('M-67 -17Q-21 -22 5 -21L29 -19Q52 -5 38 13C30 22 0 18 -24 23L-59 20Z',night,3.1)+
    fill('M-15 -20L25 -19Q42 -19 41 -1C37 12 7 13 -16 16Q-7 -1 -15 -20Z',leather,1.55)+
    fill('M-5 -17C19 -19 35 -19 36 -8Q11 -14 -2 -9Z',orange)+
    line('M-36 -18Q-19 0 -33 20M-46 -14Q-36 -8 -37 7',1.7,'#697292')+line('M2 15L21 12',1.65,'#f77347')
   fingers+=group('digit-'+i,finger,trans([x,y],a,k))
 }
 const plate=fill('M-24 -50L79 -100Q117 -105 134 -61L122 -16C139 36 81 71 4 65Z',night,2.9)+
   fill('M-2 -49L87 -89L113 -64L92 -40L112 -22L103 18L47 46L20 21Z',jet,1.8)+
   fill('M11 -47L81 -78L98 -69L65 -42Z',leather)+
   fill('M21 7L63 6L106 -36L101 -8Q68 31 34 36Z',glass)+
   weight([[20,-55],[80,-84],[103,-73]],3.63,orange)+
   line('M18 -39L28 -8M53 32L94 6',2.42,'#ef9453')+rivet([60,-30],22,true)+fx(star([53,-34],8))
 let band=fill('M-55 -70Q-3 -86 37 -71C28 -31 39 30 50 69L-36 92Q-58 5 -55 -70Z',leather,3.1)
 band+=fill('M-41 -70L29 -72Q16 -19 41 71L-22 83Q-43 8 -41 -70Z',night,2.5)
 band+=line('M-49 -65Q-48 34 -28 83M30 -69Q19 6 44 66',6.86,glint)+line('M-32 -62Q-30 6 -19 70',1.9,'#d77b50',' stroke-dasharray="5 5"')
 band+=rivet([-3,4],14,false)
 return group('hand',palm+thumb+pad+fingers+plate+group('cuff',band,trans([-15,7],-28)))+spot([184,-92],78,'url(#softContact)',0,'',6,' id="foot-shadow"')
}
