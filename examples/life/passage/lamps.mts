/** Brass lanterns, etched glass and the sentry lights of the pier.
 * Hanging parts remain free to turn under their own pins. */
import {rect,group,shove,rotate,stroke,path,oval,round,star,repeat,ink,milk,linear} from '../wind/ink.mts'
import {gold,pin,jewel} from '../wind/metal.mts'
import {foam} from './sky.mts'
export const lamps=()=>linear('paper',[[0,'#b63634'],[.126,'#f57b3c'],[.37,'#ffd778'],[.572,'#fff2a6'],[.884,'#ff8c4a'],[1,'#bd3e42']])
  +linear('turquoise-paper',[[0,'#203459'],[.182,'#0d7ca3'],[.371,'#72ead6'],[.59,'#c1ffde'],[.823,'#2fcfd7'],[1,'#127398']])
  +linear('awning',[[0,'#160f2b'],[.61,'#392344'],[.817,'#763047'],[1,'#c34c45']])
  +linear('pier-face',[[0,'#121538'],[.21,'#411e40'],[.37,'#633047'],[.57,'#361c38'],[1,'#12162f']],1,0)
  +linear('garnet',[[0,'#cd3953'],[.49,'#80214c'],[1,'#291832']],.139,.936)
  +linear('silk-flag',[[0,'#db4162'],[.121,'#b8325d'],[.527,'#752450'],[.86,'#b73e58'],[1,'#e27662']],1,.32)
  +linear('jade-flag',[[0,'#1d9d94'],[.418,'#114663'],[.65,'#175577'],[1,'#13bcac']],1,.38)
const wire='#79303c'
export function lantern(w:number,seed:number,teal=false,pendant=true){
  const glass=teal?'@turquoise-paper':'@paper',color=teal?foam:milk
  const flash=.7+.27*Math.sin(.072*w+seed*3.98)**2
  const body=path('M-18 -38L-40 -17Q-47 1 -39 20L-19 39H19L39 20Q47 0 40 -17L18 -38Z',glass,ink,2.53)
    +oval(-4,1,32,33,teal?'@glacier':'@lumen',flash)
    +path('M-19 -36L-9 -17Q-12 6 -9 21L-16 36H-8Q-3 16 -5 -12L-5 -34Z',color,undefined,0,.413)
  const hoop=stroke('M-41 -15Q2 -7 41 -15 M-41 17Q0 25 41 17',wire,1.178,.693)
    +repeat(5,i=>shove((i-2)*9,-34,stroke('M0 0 Q'+((i-2)*16)+' 36 0 71',wire,1.138,.751)))
  const bead=path('M0 -41L15 -48L21 -32L30 -34L24 -23L0 -28L-24 -23L-30 -34L-21 -32L-15 -48Z','@polish',ink,1.335)
    +path('M-30 -34Q0 -40 30 -34Q13 -29 9 -18L0 -28L-10 -18Z',gold,ink,1.357)
    +jewel(0,-35,6.315)
  const lace=path('M-16 59Q-7 65 -7 85L-3 77L0 91L3 74L8 84Q6 69 15 59L0 49Z','@garnet',ink,1.385)
    +stroke('M-6 60L-3 71M6 61L2 77M0 61V84','#ff9462',1.678)
    +pin(0,59,4.16,true)
  const chain=stroke('M0 -91V-48',ink,2.879)+stroke('M-1 -91V-48',gold,.878)
    +pin(0,-60,4.5)+pin(0,-52,3.5,true)
  const starburst=round(0,0,118,teal?'@glacier':'@helios',undefined,0,flash*.824)
    +star(-11,-8,22,color,.64*flash)
  return group('silk-lantern',body+hoop+bead+rotate(180,bead)+(pendant?chain+
    rotate(Math.sin(w*.096+seed)*5.741,lace):'')+starburst)
}
export function post(w:number,i:number,teal:boolean){
  const base=rect(-23,-37,46,42,'@brass-post',ink,2.138)+rect(-13,-169,26,141,'@pier-face',ink,2.481)
    +path('M-14 -97L-34 -123L-24 -125L0 -108L24 -125L35 -122L14 -97Z','@mullion',ink,1.911)
    +stroke('M-8 -100V-38 M8 -100V-38',gold,1.55)
    +repeat(5,i=>rect(-18,-43-9*i,36,4.927,gold,ink,1))
    +path('M-34 -163L-25 -143L0 -122L25 -143L34 -163Z','@brass-post',ink,1.899)
    +jewel(0,-128,9.85)
  return base+shove(0,-188,lantern(w,i,teal,false),0,.781)
}
