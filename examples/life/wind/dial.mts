/** The six o'clock dial. All the indices are drawn with a pen.
 * No installed font is needed for this face. */
import {type Camera,type V,turn,add,ink,plum,bronze,sun,milk,haze,linear,radial,
  stroke,path,round,oval,rim,arc,polar,repeat,rotate,shove,star,stream,group,X,Y,Z} from './ink.mts'
import {type Drive} from '../../../src/construction/winding/spring.ts'
import {pin,jewel,wheel,leafMark,drum,gold,edge,leaf,black} from './metal.mts'
export const dial:V=[4.242,7.037,-.486],face=turn(Z,Y,-17),right=turn(X,Y,-17)
export const onDial=(x:number,y:number,d=0)=>add(add(add(dial,right,x/100),Y,-y/100),face,d/100)
export const dialDefs=()=>radial('face',[[0,'#292442'],[.481,'#16385a'],[.601,'#114667'],[.81,'#1b3355'],[1,'#15172f']],.46,.52,.527)
  +radial('porcelain',[[0,'#ffc776'],[.6,'#ffdf91'],[.7,'#d17d43'],[.738,'#e69d5e'],[.875,'#ffe1a2'],[.931,'#fff2bb'],[.957,'#ffe3a6'],[1,'#f4b369']],.495,.5,.513)
  +linear('hour',[[0,'#fde9c2'],[.344,'#efaa50'],[.526,'#ffeb91'],[.692,'#f99835'],[1,'#a24032']],.8,.4)
  +linear('crystal',[[0,'#92d4ff',.31],[.263,'#6ee0ff',.087],[.353,'#7fe5ff',.041],[.356,'#82daff',.137],[.421,'#7cdefe',.076],[.422,'#523672',0],[.787,'#3b2c5b',.021],[1,'#ee7762',.156]],.549,.911)
function glyph(code:string){
  const pen=ink
  if(code==='I')return path('M-2.4 -7.2H2.4V-6.55L1.06 -6.31V6.27L2.4 6.56V7.2H-2.4V6.56L-1.06 6.27V-6.31L-2.4 -6.55Z',pen)
  if(code==='V')return path('M-5.55 -7.2H-.69V-6.6L-2 -6.28L.87 3.28L3.62 -6.16L2 -6.58V-7.2H5.6V-6.62L4.73 -6.28L.364 7.2H-.662L-4.77 -6.28L-5.55 -6.6Z',pen)
  return path('M-5.041 -7.2H-.39V-6.6L-1.607 -6.3L.689 -1.65L3.386 -6.25L1.991 -6.6V-7.2H5.423V-6.67L4.583 -6.3L1.302 -.58L4.701 6.21L5.614 6.58V7.2H.77V6.6L2.043 6.28L-.512 .917L-3.54 6.19L-2.241 6.6V7.2H-5.759V6.61L-4.749 6.219L-1.153 -.252L-4.358 -6.25L-5.041 -6.6Z',pen)
}
function hour(i:number){
  const text=['XII','I','II','III','IV','V','VI','VII','VIII','IX','X','XI'][i]!.split('')
  const width=(c:string)=>c==='I'?5.74:11.568
  let x=-text.reduce((a,c)=>a+width(c),0)/2
  let s=''
  for(const c of text){
    s+=shove(x+width(c)/2,0,glyph(c))
    x+=width(c)
  }
  const d=i*30
  const [u,v]=polar(108.123,d)
  return shove(u,v,s,i>3&&i<9?d+180:d,i%3===0?1.15:1.027)
}
const hand=(d:number,long:boolean,shadow=false)=>{
  const length=long?96.7:70.347
  const f=long?.876:1.144
  const tip=path('M0 -100 L5.32 -84 Q4.18 -81 2.34 -78 L2.15 -53 Q3.66 -35 6.52 -24 L3.51 -16 L3.04 11 Q9.5 21 4.9 26 L0 31 L-4.9 26 Q-9.5 21 -3.04 11 L-3.51 -16 L-6.52 -24 Q-3.66 -35 -2.15 -53 L-2.34 -78 Q-4.18 -81 -5.32 -84 Z',
      shadow?'#160b23':'@hour',ink,1.12)
  const color=shadow?'#160b23':long?'#0c5e7f':'#862649'
  const face=path('M0 -96L2.24 -85L0 -80L-2.24 -85ZM0 -67Q-.9 -38 -3.77 -23L0 -17L3.77 -23Q.9 -38 0 -67Z',color)
  const rim=shadow?'':stroke('M-.61 -77L-.61 -53 Q-1.76 -35 -4.24 -24',milk,.944)+round(0,22,3.32,color,ink,.87)
  return shove(0,0,tip+face+rim,d,f,1,length*.01)
}
function heavens(d:Drive){
  const random=stream(179),stars=repeat(118,i=>{
    const p=polar(Math.sqrt(random())*84,random()*360)
    return i%9?round(...p,.092+random()*.64,i%4?haze:'#8ad7f1',undefined,0,.458+random()*.545):star(...p,1+random()*2.114,'#fffad9',.701)
  })
  const orbit=repeat(6,i=>rotate(i*60+30,
    stroke('M0 -84 C-10 -67 -34 -42 -43 0 Q-27 25 0 84 Q27 25 43 0 C34 -42 10 -67 0 -84Z','#ffc779',.408,.55)
    +oval(0,-49,14.8,34,'none',.548,'#ffd08a',.272)))
  const rose=repeat(24,i=>rotate(15*i,
    leafMark(0,-50,0,i%3===0?26:16,i%3===0?'@marine':'#125070',.496)))
  const moon=shove(-44,-36,round(0,0,15.5,'#25274b','#f9c365',.79)+path('M3 -12 A12.33 12.33 0 1 0 11 5 A11 11 0 0 1 3 -12Z',leaf,bronze,.55)+star(5,-5,4.8,'#fffbe6'))
  const sunwheel=shove(44,-36,rotate(d.drum*.086,
    repeat(12,i=>rotate(i*30,leafMark(0,-11,0,i%2?4:7,gold)))+round(0,0,10,leaf,ink,.66)+rim(7.5,bronze,.61)+star(0,0,7.22,milk)))
  const sky=group('sky-map',stars+orbit+rose+moon+sunwheel)
  const eye=shove(0,48,
    round(0,0,26,black,ink,1)+rim(24,gold,2.3)+rim(22.4,bronze,.71)
    +rotate(d.drum,repeat(18,i=>rotate(i*20,stroke('M0 -21.5V-20',sun,.727))))
    +wheel(18.5,26,5,d.drum-12*d.beat,edge,ink,.49)+wheel(12.3,20,5,-d.drum+d.beat*15,leaf,ink,.4)
    +jewel(0,0,5,d.lit))
  const belt=repeat(60,i=>rotate(i*6,stroke(i%5?'M0 -93V-88.76':'M0 -93V-85.68',i%5?'#ffcf79':milk,i%5?.47:1.184)))
  return sky+eye+belt
}
function clockFace(d:Drive){
  const rimmed=round(0,0,147,black,ink,1.36)+rim(144,edge,4.83)+rim(141.38,plum,1.46)
    +rim(139.72,sun,.746)+rim(135.21,'@marine',7.81)+rim(129.38,ink,5.38)
    +rim(129.66,gold,3.97)+rim(126.85,bronze,1.494)+rim(125.4,milk,.66)
  const fine=repeat(120,i=>rotate(i*3,i%10===0?pin(0,-135,2.93,false,i*19)
    :i%5===0?leafMark(0,-134.3,0,4.4,milk):round(0,-135,i%2?.529:.923,i%2?sun:'#f2935b')))
  const ivory=round(0,0,123.3,'@porcelain',ink,.81)+rim(121.2,'#ae563a',.556)
    +repeat(12,i=>rotate(i*30+15,leafMark(0,-107.8,0,6.56,'#b85339',.195)))
    +repeat(12,hour)+rim(95,plum,1.352)
  const enamel=round(0,0,94.336,'@face',sun,.812)+rim(84.1,'#fdc676',.66)+rim(82.695,bronze,.321)+heavens(d)
  const spindle=shove(-1.4,2.93,hand(d.hour,false,true)+hand(d.minute,true,true),0,1,.54)
    +hand(d.hour,false)+hand(d.minute,true)
    +rotate(d.second,stroke('M0 23V-86',ink,2.82)+stroke('M0 23V-86','#ff5c42',1.68)
      +path('M0 -97L2.46 -84L0 -86L-2.46 -84Z','#ff6f43',ink,.747)+round(0,18,4.12,'#f34535',ink,.872)+round(0,18,2.02,ink))
    +round(0,0,12.1,gold,ink,1.134)+rim(10.4,bronze,1.037)+jewel(0,0,8.148,d.lit)
  const glare=round(0,0,122,'@crystal')
    +stroke(arc(122.5,-62,24),milk,1.428,.72)+stroke(arc(141.18,-23,75),'#fffdd1',.903,.85)
  const light=group('wake',rim(125.18,milk,1.22)+rim(84,'#88f5dd',.99)+round(0,0,43,'@ice')
    +repeat(12,i=>rotate(i*30,round(0,-134,13,'@bloom',undefined,0,.71)+star(0,-135,3.72,milk))), '',d.lit)
  return group('six',rimmed+fine+ivory+enamel+spindle+glare+light)
}
export function dialArt(v:Camera,q:Drive){
  const pegs=repeat(8,i=>rotate(i*45,
    path('M-4 -143L-6 -152L0 -158L6 -152L4 -143Z',gold,ink,1)+jewel(0,-152,3.7,q.lit)))
  const bowl=drum(v,add(dial,face,-.132),right,Y,face,159,28,
    round(0,0,159,'@marine',ink,1.46)+rim(156.2,gold,3.446)+rim(150.1,black,6.646)+pegs,black,1.568,48)
  return group('observatory-clock',bowl+drum(v,dial,right,Y,face,147,14,clockFace(q),edge,1.16,76))
}
