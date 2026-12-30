/** Five Fifty-Nine. An unscored two-character drawing.
 * The props and the station are original paths. No saved views are pasted.
 * Both actors share the camera elevation. Retain their measured height ratio. */
import {stage,type LifeInput,move,type Stage} from '../../src/construction/life/model.ts'
import {drawStage} from '../../src/construction/life/drawing.ts'
import {editLifePose,type LifeMoves} from '../../src/construction/life/adjust.ts'
import {group,type P,shift} from '../../src/construction/life/ink.ts'
import {shot} from './poses.mts'
import {doc,save,place,isolated,label} from './paper.mts'

const ink='#252236',gold='#f8bd56',brass='#bb6c37',cream='#ffebbc',sun='#ffda84',leather='#79443e',
 red='#b03a31',pine='#214855',turq='#507e81',ivory='#fffae6',night='#203243',green='#246368'
function path(d:string,fill='none',w=0,c=ink){
 return `<path d="${d}" fill="${fill}"${w?' stroke="'+c+'" stroke-width="'+w+'"':''}/>`
}
const draw=(d:string,w=2,c=ink)=>path(d,'none',w,c)
const circle=(x:number,y:number,r:number,fill:string,w=0,c=ink,ry=r)=>
 `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${fill}"${w?' stroke="'+c+'" stroke-width="'+w+'"':''}/>`
const rect=(x:number,y:number,w:number,h:number,col:string,s=0,c=ink,r=0)=>
 `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${col}"${s?' stroke="'+c+'" stroke-width="'+s+'"':''}/>`
const repeat=(n:number,fn:(i:number)=>string)=>Array.from({length:n},(_,i)=>fn(i)).join('')
const rot=(a:number,art:string)=>`<g transform="rotate(${a})">${art}</g>`
const at=(p:P,s:string,a=0,z=1)=>place(rot(a,s),p[0],p[1],z)
function gear(r:number,n:number,c:string,offset=0){
  const d=(x:number)=>Math.round(x*100)/100
  const outline=Array.from({length:n},(_,i)=>[[.01,.866],[.17,1],[.48,1],[.618,.866],[.92,.866]].map(([a,k])=>{
    const t=2*Math.PI*(i+a!)/n+offset
    return d(Math.cos(t)*k!*r)+' '+d(Math.sin(t)*k!*r)
  }).join(' ')).join(' ')
  return path('M'+outline+'Z',c,1.2,ink)+circle(0,0,r*.66,night,.7)+circle(0,0,r*.291,c,1,ink)+circle(0,0,r*.141,ink)
}
function clock(face:boolean){
  let s=circle(0,0,116,night,4)+circle(0,0,109,brass,2.5)+circle(0,0,103,gold,2)
  s+=repeat(12,i=>rot(i*30,circle(0,-106,2.6,cream,1.19)))
  s+=circle(0,0,98,leather,1.63)+circle(0,0,94,cream,1.4)+circle(0,0,88,ivory,1.046,brass)
  s+=repeat(60,i=>rot(6*i,draw('M0 -85 V'+(i%5?-80:-76),i%5?1.542:3.05,i%5?leather:ink)))
  for(let n=1;n<=12;n++){
    const a=n*Math.PI/6
    if(n%3===0||face){
      s+=label(String(n),Math.sin(a)*65,7.65-Math.cos(a)*65,face?20:26,night,'Georgia, serif',700,'middle')
    }else s+=circle(Math.sin(a)*66,-Math.cos(a)*66,2.87,brass,1.21)
  }
  s+=circle(0,0,43,'none',1.9,'#e4bc80')
  s+=path('M-28 -19 Q-14 -19 0 -10 Q16 -18 28 -19 L14 -11 L0 -5 L-15 -11 Z',brass)
  s+=rot(178,path('M-2 16L-5 -13L-2 -39L0 -51L4 -31L6 -18L2 16Z',night,1.79))
  s+=rot(354,path('M-2 16L-3 -42L0 -76L3 -42L2 16Z',night,1.38))
  return s+circle(0,0,7,brass,2.046)+circle(-1,-1,3.8,gold)
}
function chain(points:P[]){
  let s=''
  for(let i=1;i<points.length;i++){
    const [x,y]=points[i-1]!,[u,v]=points[i]!,l=Math.hypot(u-x,v-y),n=Math.ceil(l/4.513)
    s+=draw(`M${x} ${y} L${u} ${v}`,2.58,ink)
    s+=repeat(n,j=>circle(x+(u-x)*j/n,y+(v-y)*j/n,1.881,gold,.84,leather))
  }
  return s
}
function watch(v:Stage){
  const [x,y]=v.symbol('rightF23'),dx=-28,dy=100
  let piece=circle(dx,dy,24,brass,1.895)
  piece+=place(clock(false),dx,dy,.192)
  piece+=circle(dx,dy-26,5,'none',1.575)+circle(dx,dy-26,3,'none',1.124,brass)
  piece+=rect(dx-4,dy-25,8,4,gold,1.05,ink,1.7)
  piece+=draw('M-38 80Q-54 95 -44 113',1.117,cream)
  const line=chain([[-1,5],[-10,28],[-18,47],[-28,72]])
  return group('pocket-watch',place(line+piece,x,y))
}
function ticket(v:Stage){
  const p=shift(v.symbol('rightF23'),14,-12)
  const disc=path('M-21 -23H57V-5C52 -5 52 4 57 4V23H-21V5C-15 4 -15 -5 -21 -5Z',cream,1.884)
    +rect(-16,-19,68,38,'none',.795,brass,2)
    +rect(40,-18,11,36,red)
    +draw('M35 -20V20M41 -12H51M41 13H51',.574,brass)
    +label('6',16,10,28,red,'Georgia, serif',700,'middle')
    +draw('M-12 15H32M-11 -15H32M-10 10H3M-9 7H4',.69,brass)
    +circle(45.41,0,2.4,cream)
  return group('ticket',at(p,disc,-24))
}
function scarf(v:Stage){
  const p=v.pt(move(v.get('neck'),v.chest,0,0,-.147))
  const a=path('M4 0 C-71 16 -131 -25 -200 -1 C-241 13 -265 37 -295 32 L-274 55 L-303 61 C-248 85 -202 28 -152 30 C-108 31 -58 62 -4 20Z','#a52e36',2.35)
    +path('M-2 5 Q-81 23 -128 5 Q-98 5 -51 24 L-27 33 Q-13 31 3 16Z','#791d32')
    +draw('M-247 20Q-242 44 -225 51',4.129,gold)
    +draw('M-245 33Q-205 5 -176 6M-190 18Q-153 10 -118 23',1.231,'#eb6842')
  const b=path('M6 4 C-68 -14 -86 -80 -165 -76 C-225 -73 -252 -49 -333 -83 L-313 -54 L-354 -54 C-284 -7 -236 -25 -169 -32 C-103 -38 -77 31 -3 21Z','#cf4031',2.28)
    +path('M-328 -49C-276 -21 -226 -53 -164 -49 C-104 -45 -81 18 -13 18 C-69 15 -100 -41 -161 -32 Q-265 -18 -287 -27Z','#992239')
    +draw('M-306 -63Q-291 -51 -257 -54M-222 -61C-129 -83 -123 -49 -70 -20M-141 -57Q-102 -45 -78 -20',1.65,'#ffa45d')
    +path('M-269 -65 Q-251 -46 -263 -25L-255 -25 Q-242 -44 -260 -65Z',gold,.843)
    +draw('M-245 -65Q-227 -46 -239 -27',1.41,gold)
  return group('silk',at(p,a+b))
}
const oruEdit:LifeMoves=[{part:'head',turn:[-21,-19,2]},{part:'leftHand',by:[-.534,-.432,-.357],turn:[-12,16,-19]},{part:'rightHand',by:[.095,.529,.527],turn:[-18,-2,25]}]
const amaEdit:LifeMoves=[{part:'head',turn:[8,-13,0]},{part:'rightHand',by:[-.191,.114,.227],turn:[-8,6,-8]}]
function actor(who:'oru'|'ama'){
  const isO=who==='oru'
  const q:LifeInput=isO?shot(who,1,2,{azimuth:-55,elevation:6,expression:'listen',gaze:[.75,.32],scarf:'none'}):
    shot(who,4,4,{azimuth:45,elevation:6,expression:'wry',seat:'stool',gaze:[-.83,-.069]})
  q.pose=editLifePose(q.pose,isO?oruEdit:amaEdit)
  const v=stage(q)
  const art=drawStage(v)
  const slot=art.indexOf('<g data-part="right-hand"')
  if(slot<0)throw Error('Missing hand layer')
  const maxReach=Math.max(...Object.values(v.limbs).map(l=>l.chain.residual))
  if(maxReach>.001)throw Error('Unreachable target on '+who)
  const scene=(isO?scarf(v):'')+art.slice(0,slot)+(isO?ticket(v):watch(v))+art.slice(slot)
  const thread=isO?'':group('watch-thread',at(v.symbol('rightF23'),chain([[-1,5],[-10,28],[-18,47]])))
  return {q,v,scene:group(who,scene+thread),maxReach}
}
const runner=actor('oru'),maker=actor('ama')
const oru=place(runner.scene,722,683,1.592)
const ama=place(maker.scene,1684,821,1.592*(1.4709656/1.5706625))
const W=2400,H=1400
function stageProof(){
  return doc('Five Fifty-Nine · acting study',W,H,oru+ama)
}
save('Art/Acting study',stageProof())

isolated('Recipes/Chase',runner.q)
isolated('Recipes/Deadline',maker.q)

function sky(){
  const far='#f2c18d'
  const cloud='#fff5d9'
  const bird=(x:number,y:number,r:number,a:number)=>at([x,y],
    path('M-28 -6Q-17 -11 -6 -6 Q-3 -5 1 -1 Q11 -11 20 -10L32 -8Q11 -9 3 4L7 9L0 6L-6 8L-2 3Q-11 -6 -28 -6Z','#47717a'),a,r)
  const clouds=path('M0 195 Q99 140 168 198 Q222 139 321 125 Q431 90 511 179 C618 132 698 230 757 233 Q826 254 855 319 Q751 324 632 331 C794 352 887 398 983 399 Q1461 408 1554 226 Q1565 196 1718 197 C1886 52 2002 146 2052 115 L2400 182 V869 H0Z',cloud)
     +path('M1557 217Q1625 169 1679 188Q1732 147 1786 173L1852 147Q1803 219 1557 217Z M544 73Q612 36 672 72Q735 54 782 101L867 119Q744 119 688 102Q593 81 544 73Z',cloud)
     +path('M101 403Q529 380 739 452Q591 415 572 458L353 494L0 539V442Z M1533 431Q1695 415 1763 368 Q1948 373 2040 343 L2054 394L1705 467Z','#ffe7ba')
     +path('M0 521C219 562 547 477 753 576 Q871 498 968 576 Q1064 579 1102 604Q1300 629 1359 580 C1432 563 1514 443 1625 532 Q1742 458 1853 489 C1962 422 1950 477 2100 390L2400 432V823H0Z','#ffe2b1')
  let s=rect(0,0,W,H,'#96cbd0')+clouds
  s+=path('M0 597L475 535L640 591Q759 555 911 667C1249 776 1357 559 1531 562L1561 551L1611 548L1640 566Q1821 549 1950 513L2013 521L2400 447V964H0Z',far)
  s+=path('M0 617L695 641L796 664Q921 659 987 723L1376 711L1588 672Q1813 554 1963 557L2400 576V978H0Z','#e0af8a')
  s+=bird(1438,303,.948,19)+bird(1510,245,.66,-7)+bird(1457,212,.45,3)+bird(779,154,.545,-14)+bird(720,136,.37,7)
  return group('beyond-the-bay',s)
}
function city(){
  const dim='#c08068',roof='#b87159',white='#ffe5b8'
  function roofline(i:number){
    const roofs=['#cc8560','#d0916b','#b96e59','#d18966']
    const walls=['#ffd699','#ffe1b0','#ffcb85','#ffe2b9']
    const color=walls[(i*31)%4]!
    const x=i*104,y=(i>=8&&i<=15?666:621)+Math.sin(i*4.874)*57+Math.cos(i*2.11)*38
    let d=path('M-8 2L50 -31L112 0L74 14Z',roofs[i%4]!)
    d+=rect(-5,3,110,206,color)+path('M69 4H106V199H69Z',dim)
    d+=rect(-9,-2,120,7,roofs[i%4]!)
    d+=repeat(2,j=>repeat(3,k=>rect(4+j*31,23+k*53,15,25,'#dc9a70',0,'',7)))
    d+=repeat(2,k=>rect(82,23+k*53,10,25,white))
    if(i%3===0)d+=rect(16,-44,14,30,dim)+rect(14,-46,18,5,roofs[1]!)
    return place(d,x,y)
  }
  function bellTower(x:number,y:number,k:number){
    let b=rect(-32,12,64,385,white)+rect(14,18,18,371,dim)
    b+=path('M-33 0V-22Q-30 -40 -13 -50L-3 -63L0 -92L4 -64Q24 -45 30 -32L34 -21V0Z','#73a0a0')
    b+=path('M-30 -5Q-29 -46 -3 -59Q-17 -49 -15 -5Z','#b3cfb7')+circle(0,-82,5,roof)
    b+=rect(-40,-8,80,10,roof)+rect(-36,2,72,7,'#edab73')
    b+=rect(-33,10,66,9,white)+rect(-40,71,80,12,dim)+rect(-39,71,76,5,roof)
    b+=repeat(3,i=>rect(i*22-28,21,13,45,i===2?'#a4685e':roof,0,'',6.4))
    b+=rect(-30,82,45,4,'#ffa465')+rect(-19,125,21,51,dim,0,'',10)
    return place(b,x,y,k)
  }
  let s=repeat(24,roofline)
  s+=bellTower(485,579,1.02)+bellTower(1907,455,1.134)+bellTower(1086,705,.57)
  s+=path('M0 804Q392 739 637 772Q780 753 834 783Q1134 775 1300 762Q1393 734 1519 758Q1794 741 2186 771L2400 752V917H0Z','#c79676')
  s+=path('M640 781 H1875 V880 H640Z','#fbd6a3')+rect(0,797,W,112,'#90b8ae')
  s+=repeat(34,i=>rect(i*74+(i*59)%74,804+((i*47)%71),14+(i*41)%126,i%2?2:5,i%3===1?'#fce2b8':'#b8d2bf',0,ink,2))
  s+=path('M1136 781L1159 775H1296L1281 783L1246 787H1172Z','#af7761')
  s+=path('M1213 772V709L1269 771ZM1206 772H1173L1206 733Z','#fff3ce')
  s+=draw('M1210 778V705',2.15,dim)+path('M1210 707L1183 710L1210 716Z',roof)
  return group('old-town',s)
}
function pier(){
  const rail='#547f7d',face='#80aaa2'
  let s=rect(0,891,W,93,'#d89369')+rect(0,884,W,22,'#fae2a9')
  s+=rect(0,888,W,8,rail)
  s+=repeat(21,i=>{
    const x=i*124
    const a=path('M-6 0H6L5 122H-5Z',rail)+rect(-4,10,3,109,face)+rect(-11,106,22,16,rail,0,ink,2)
    const loop=draw('M5 21 Q58 98 118 21M5 98Q61 33 118 98',5,rail)
    return place(a+loop,x+12,765)
  })
  s+=rect(0,760,W,13,rail)+rect(0,757,W,5,'#f9ba72')
  s+=repeat(6,i=>{
    const x=12+i*496
    return rect(x-12,744,24,153,pine)+rect(x-9,751,5,137,turq)+rect(x-21,753,42,15,green,1.6,pine,3)
      +rect(x-16,749,32,5,gold)+circle(x,742,13,rail,2,pine)+circle(x-4,738,4,cream)
  })
  return group('iron-rail',s)
}
function platform(){
  let s=rect(0,905,W,495,'#e6a876')
  s+=rect(0,916,W,484,'#f7ce94')
  const ray=(x:number,y:number)=>Math.round(1216+(x-1216)*(y-566)/834)
  const rows=[936,968,1010,1064,1137,1233,1364,1549]
  rows.forEach((y,i)=>{
    const a=i?rows[i-1]!:916
    for(let j=-7;j<13;j++){
      const x=j*493+(i%2===0?218:0)
      const value=(j*17+i*39+297)%7
      if(value<3)s+=path(`M${ray(x,a)} ${a} L${ray(x+493,a)} ${a} L${ray(x+493,y)} ${y} L${ray(x,y)} ${y}Z`,['#fbd7a0','#f4c690','#ffda9e'][value])
      s+=draw(`M${ray(x,a)} ${a}L${ray(x,y)} ${y}`,1+i*.19,'#da9666')
    }
    s+=rect(0,y,W,1+i*.26,'#dc9865')+rect(0,y+2,W,1+i*.37,'#ffe0a5')
  })
  s+=path('M0 905H442L43 1400H0Z M2120 905H2400V1400H2295L2172 1219L2040 1215L1922 1054Z M0 905H2400V915H0Z','#e1a070')
  s+=path('M0 1004L176 985L209 992L0 1015Z M168 1284L370 1280L413 1283L204 1291Z M1019 1176L1213 1171L1254 1174Z M1112 1338L1616 1336L1628 1342L1139 1342Z M1521 1064H2003L1998 1068H1539Z','#ffedbb')
  s+=path('M0 1212Q97 1206 182 1209L141 1218Q68 1223 0 1218Z M527 1333L680 1331L642 1339H481Z M939 1045L1055 1040L1067 1042Z M1557 1283L1731 1281L1715 1286H1518Z','#e9ad7d')
  return group('platform',s)
}

function shade(){
  const color='#b96b55',kelp='#93504a',peach='#da8a61'
  return group('shadows',
    circle(483,1196,391,peach,0,ink,25)+circle(609,1196,198,color,0,ink,14)
    +circle(303,1179,153,peach,0,ink,8)+circle(257,1177,91,color,0,ink,6)
    +circle(1646,1211,301,peach,0,ink,35)
    +circle(1538,1224,273,color,0,ink,21)+circle(1770,1213,147,color,0,ink,17)
    +circle(1409,1210,109,kelp,0,ink,10)+circle(1710,1246,78,kelp,0,ink,10)
    +repeat(3,i=>circle([1526,1667,1857][i]!,[1211,1195,1214][i]!,26,kelp,0,ink,5.3)))
}
function main(){
  const art=sky()+city()+pier()+express()+platform()+shade()+canopy()+cases()+oru+ama
  return doc('Five Fifty-Nine · A Song for Six',W,H,art)
}
save('Five Fifty-Nine',main(),1.5)

function beam(){
  let a=path('M-10 -20H905 C508 7 160 119 -10 538Z',pine,3)
  a+=path('M18 23H527C263 63 109 189 18 359Z','#83b1b1',2.71,night)
  a+=path('M10 49L297 110L260 129L10 69Z M10 231L165 179L141 214L10 253Z M247 9L294 107L269 111L220 14Z M84 9L185 192L156 200L57 10Z',green,3,night)
  a+=draw('M69 13L164 189M12 239L139 192M17 54L254 105M231 4L284 105',3,'#80aca1')
  a+=draw('M-7 431C115 132 353 16 760 -15',41,pine)
  a+=draw('M-7 431C115 132 353 16 760 -15',9,night)
  a+=draw('M-20 541C118 204 287 40 833 -18',9,gold)
  a+=draw('M-8 524C104 254 278 63 757 -16',2.6,cream)
  a+=path('M-3 556Q84 361 144 291 Q-1 433 25 343Q48 320 69 317 Q129 286 87 269 C65 254 25 291 -4 304Z',pine,3,night)
  a+=draw('M-6 404Q9 310 54 286Q104 259 89 293L80 300',3,gold)+circle(78,300,5,brass,2)
  a+=draw('M2 361Q54 348 195 204M81 274Q114 255 153 242',5,night)
  const rivets=[[35,296],[84,222],[144,163],[213,114],[291,74],[389,39],[509,8]]
  for(const [x,y] of rivets)a+=circle(x!,y!,6.3,brass,2,night)+circle(x!-1.5,y!-1.4,3.5,sun)
  return a
}
function column(){
  const blue='#2e6270'
  let s=rect(-59,-100,118,1233,night,4,ink,8)+rect(-52,-5,35,1130,green)+rect(-53,120,9,919,'#69938c')
  s+=rect(-17,-5,51,1130,blue)+rect(-11,9,9,1010,pine)+rect(26,9,5,1034,night)
  s+=rect(-40,-5,5,1009,'#9bb7a4')
  s+=path('M-79 49 Q-18 120 -60 168 L-50 211 H50L60 168Q32 87 78 49Z',green,3)
  s+=draw('M-46 64Q-25 131 -36 160H26Q20 88 45 74M-4 65V157',4,turq)
  s+=path('M-61 873H55 L67 988L87 1036V1151H-90V1045L-66 977Z',pine,3)
  s+=path('M-43 891L-56 1030L-71 1060V1138H-30L-28 1033V890Z',blue)
  s+=rect(-81,1040,159,116,green,3,night,7)+rect(-68,1055,123,93,pine,1.47,ink,6)
  for(const [y,w] of [[41,81],[160,67],[207,69],[855,66],[886,67],[1027,85],[1137,102]] as const){
    s+=rect(-w,y,w*2,24,pine,3,night,6)+rect(-w+1,y+1,w*2-4,6,gold,0,ink,3)
      +rect(-w+14,y+8,57,12,green)+circle(w-16,y+13,4,brass,1,ink)
  }
  return group('pier',s)
}
function platformSign(){
  let s=rect(-118,-102,236,204,night,4,ink,27)+rect(-108,-92,216,184,red,3,gold,21)
  s+=rect(-101,-84,202,168,'none',1.62,cream,18)+path('M-99 46Q-6 74 100 12V67Q98 82 81 82H-83Q-100 81 -99 64Z','#8d3434')
  for(const i of [-1,1])for(const j of [-1,1])s+=circle(i*87,j*70,5.2,brass,2,night)+circle(i*87-1,j*70-1,2.441,cream)
  s+=label('6',0,54,158,cream,'Georgia, serif',700,'middle')
  s+=path('M-82 10L-57 0L-82 -9L-76 0Z M82 10L57 0L82 -9L76 0Z',gold)
  return group('platform-six',s)
}
function canopy(){
  let s=place(beam(),0,0,.9)
  s+=' <g transform="translate(2200 0) scale(-.94 .94)">'+beam()+'</g>'
  s+=path('M2170 15L2442 11V237L2193 127Z',pine,3)
  s+=draw('M2185 54L2409 192',11,night)+draw('M2184 87L2401 221',6,gold)
  s+=circle(2141,1154,227,'#ba7459',0,ink,25)+place(column(),2194,0)
  s+=place(platformSign(),2194,413,.946)
  s+=rect(0,0,W,22,night)+rect(0,20,W,8,green)+rect(0,24,W,4,gold)
  s+=rect(1202,-10,68,100,pine,3,night)+rect(1215,-9,42,74,gold,2)
  s+=path('M1236 21Q1195 106 1101 88L1089 71C1065 29 1128 32 1118 61Q1116 67 1108 67M1236 21Q1277 106 1371 88L1383 71C1407 29 1344 32 1354 61Q1356 67 1364 67','none',9,night)
  s+=draw('M1107 68Q1118 60 1111 49 M1364 65Q1351 55 1360 46',3.15,gold)
  s+=draw('M1089 62H1382',5,night)+place(clock(true),1236,181,1.054)
  return group('iron-and-brass',s)
}

function express(){
  const sea='#368387',edge='#203c4a',light='#82b8aa',fire='#d64732'
  let s=path('M-60 377Q16 372 55 390L205 428L306 579L355 900L-60 920Z',pine,4,edge)
  s+=path('M-28 373 Q117 353 185 422 C284 502 337 624 341 742L348 853H-13Z',sea,3,edge)
  s+=path('M-42 387Q106 377 185 429Q282 509 311 636Q258 507 173 463Q90 419 -42 432Z',light)
  s+=path('M-15 413 Q99 409 177 456Q227 490 261 550L257 561Q201 517 139 507L-14 497Z',night,4,edge)
  s+=path('M-18 423Q48 418 84 431L109 495L-18 487Z M98 434Q185 452 242 539Q190 506 123 498Z',turq,1,edge)
  s+=path('M-41 451L20 420L52 424L-17 477Z M-2 491L62 427L73 431L20 492Z M112 471L138 447L153 455L121 490Z','#91baa9')
  s+=path('M-18 531Q153 514 272 604C152 550 95 570 -20 562Z',cream,1.67,edge)
  s+=draw('M-35 536Q98 527 173 560',4,'#fcba63')
  s+=path('M-24 627Q159 615 323 724C149 682 -1 734 -28 719Z',pine)
  s+=path('M-21 679 Q161 657 322 730L340 760 Q127 708 -20 748Z',gold,3,edge)
  s+=path('M-17 696L44 689L200 707L293 733L339 752V794H-17Z',red,2,edge)
  s+=path('M-11 767L349 814L358 875H-11Z',pine)
  s+=path('M-19 764C138 747 220 793 332 808M-4 831Q127 809 325 853','none',7,edge)
  s+=draw('M-10 824Q123 803 309 846',3.83,light)
  const lamp=circle(0,0,64,pine,4,edge)+circle(0,0,53,brass,2)+circle(0,0,47,gold,2.57)+circle(0,0,39,cream,2)+circle(-5,-7,28,ivory)
    +path('M-37 5L-9 -30L5 -27L-28 14Z M-23 28L29 -22L20 -32L-33 19Z','#fffdf5')
    +repeat(8,i=>rot(i*45,circle(0,57.5,2.8,gold,1.71)))
  s+=at([204,634],lamp,12,.872)
  s+=draw('M-27 612Q46 597 112 611M-4 622Q64 611 106 621M-14 637Q82 623 111 636',4,light)
  s+=draw('M310 638Q354 664 361 734L372 847H354',7,night)
  s+=draw('M312 637Q350 657 359 734L370 840',3,gold)
  s+=path('M-24 846Q166 818 362 873L397 924H-30Z',fire,4,edge)
  s+=rect(14,844,98,19,pine,3,edge,9)+rect(272,866,96,19,pine,3,edge,9)
  s+=path('M0 863L42 882Q46 853 96 860Q100 815 159 844Q191 806 229 836Q275 794 309 815 C363 739 413 809 408 832Q452 792 490 831 Q532 824 532 876L636 920H0Z','#a4c9bb')
  s+=path('M0 886Q41 837 114 880Q155 853 191 872Q213 837 258 851Q279 831 303 841Q352 802 399 861Q480 842 522 906H0Z','#f8edc8')
  s+=path('M328 766Q324 744 348 733Q360 690 396 703Q391 659 447 666Q475 633 523 659Q546 678 504 691Q474 676 450 708Q409 697 397 731Q370 719 355 752Z','#fff5dc')
  s+=circle(423,616,20,'#fff6da')+circle(463,630,8,'#fff6da')+circle(335,783,8,'#fff6da')
  return group('bay-express',s)
}

function cases(){
  function valise(c:string,l:string,d:string,top:boolean){
    let z=path('M-115 -129L-78 -151Q-67 -157 -45 -156H150L104 -124Z',l,2.7)
    z+=path('M104 -127L144 -155Q167 -155 166 -140V-40Q167 -31 158 -27L112 0Z',d,2.7)
    z+=path('M-119 -116Q-117 -130 -103 -131H105Q119 -129 120 -116V-14Q119 0 105 0H-107Q-118 0 -119 -12Z',c,2.711)
    z+=rect(-108,-119,218,108,'none',1.67,l,7.46)
    z+=rect(-118,-97,236,12,d,1.3)+path('M120 -98L166 -125V-116L120 -85Z',night,1.3)
    z+=draw('M-115 -94H111',2.36,brass)
    z+=path('M115 -116Q115 -129 96 -130L82 -130Q85 -98 119 -98L127 -104L127 -132Z M-80 -130Q-80 -110 -119 -98L-118 -119Q-114 -131 -103 -130Z M-85 -1Q-87 -23 -118 -29V-14Q-117 -4 -106 -1Z M79 -1Q80 -23 119 -27V-12Q118 0 103 -1Z',d,1.86)
    for(const i of [-1,1]){
      const x=i*62
      z+=path(`M${x-8} 0V-131L${x+35} -156H${x+53}L${x+9} -130V0Z`,leather,1.79)
      z+=draw(`M${x-5} -4V-129L${x+39} -154`,1.268,brass)
      z+=rect(x-13,-106,26,28,gold,2.1,ink,4)+rect(x-8,-99,16,15,leather,1.9,ink,2)
      z+=rect(x-1,-99,3,12,cream,1)
      z+=repeat(4,j=>circle(x,-69+j*14,2.04,night))
      z+=circle(i*107,-12,4,brass,1.27,ink)+circle(i*107,-116,4,gold,1.56,ink)
    }
    z+=rect(-14,-103,28,27,gold,2,ink,5)+circle(0,-91,4.3,night)+draw('M0 -93V-83',3,night)
    z+=draw('M-5 -142L-4 -160Q-4 -169 11 -169H45Q59 -169 58 -158V-141',12,ink)
    z+=draw('M-5 -142V-160Q-4 -169 11 -169H45Q59 -169 58 -158V-141',8,leather)
    z+=draw('M-5 -162Q-4 -171 12 -171H43',2.09,'#d1895d')
    z+=rect(-14,-145,20,7,gold,1.84,ink,3)+rect(50,-145,20,7,gold,1.84,ink,3)
    if(top){
      const tag=path('M-15 0L-24 11V60H24V11L15 0Z',cream,2)+circle(0,7,4,brass,2)+draw('M-17 50H15',1.43,brass)+place(gear(15,10,brass),0,30)
      z+=draw('M16 -171 Q42 -154 51 -148Q66 -144 88 -119V-100',2.65,ink)
      z+=at([96,-105],tag,-20,.86)
    }else{
      z+=circle(-21,-42,22,cream,1.9,ink)+circle(-21,-42,19,green,1.1,brass)
      z+=path('M-36 -42L-22 -37L-6 -44L-21 -32Z M-36 -48L-21 -39L-5 -48L-20 -43Z',sun)
      z+=at([30,-49],rect(-15,-23,30,46,'#faf2cf',1.27,ink,1)+rect(-11,-19,22,38,'#ca4c32')+label('6',0,10,29,cream,'Georgia',700,'middle'),17)
    }
    return z
  }
  const a=valise('#913e3e','#da8051','#552e38',false)
  const b=valise('#397575','#8fb899','#234354',true)
  let s=circle(2129,1219,214,'#bb6d55',0,ink,24)+circle(2166,1212,189,'#8a5242',0,ink,15)
  s+=at([2143,1221],a,-2,1.34)+at([2126,1041],b,1.4,1.052)
  return group('checked-baggage',s)
}
