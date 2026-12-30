import {group,path,stroke,linear,radial,rotate,wheel,gold,edge,shove,jewel,round,arc,rim,polar,repeat,ink,night,
  deep,pearl,op,add,seat,star,pulse,ease} from './paper.mts'
import {bell} from '../../../src/construction/keeper/leviathan.ts'
import {keeperTime} from '../../../src/construction/keeper/ratchet.ts'
import {type Whale} from './hull.mts'
export const clockDefs=()=>radial('faceDawn',[[0,'#fff8d7'],[.54,'#ffefba'],[.88,'#f7cf8e'],[1,'#be6749']],.52,.43,.654)
  +linear('leafShadow',[[0,'#14244b'],[.47,'#17526b'],[.56,'#12364c'],[1,'#091734']])
function numerals(){
  // Four engraved cardinal marks. Keep them upright at the two sides.
  const i=path('M-1.9 -5.4H1.9V-4.78L.91 -4.31V4.16L1.91 4.72V5.4H-1.9V4.72L-.84 4.16V-4.31L-1.9 -4.78Z',deep)
  const x=path('M-4 -5.4H-.08V-4.89L-1 -4.36L1.14 -.439L3.43 -4.56L2.36 -4.94V-5.4H5.31V-4.86L4.53 -4.31L1.67 .49L3.91 4.49L4.94 4.88V5.4H1.12V4.94L2 4.47L-.16 .72L-2.56 4.41L-1.53 4.98V5.4H-4.64V4.92L-3.73 4.41L-.716 -.16L-3.35 -4.43L-4 -4.84Z',deep)
  const v=path('M-4.73 -5.4H-.61V-4.87L-1.72 -4.45L.58 2.54L3.24 -4.5L2 -4.9V-5.4H5.22V-4.9L4.16 -4.44L.38 5.4H-.44L-3.8 -4.41L-4.73 -4.87Z',deep)
  return shove(-4.7,-58,x)+shove(2.541,-58,i)+shove(6.94,-58,i)
    +shove(-62,0,i)+shove(-55.54,0,x)+shove(53,0,i)+shove(57.86,0,i)+shove(62.47,0,i)
    +shove(-2.26,58,v)+shove(5.28,58,i)
    +repeat(12,j=>j%3?rotate(j*30,path('M0 -64.5L2.39 -57.11L0 -53.2L-2.39 -57.11Z','#7f3a2e')):'')
}
function arm(long:boolean,d:number){
  const lance=long?'M0 -82L4.8 -72L1.59 -62 L2.1 -27Q2.38 -22 5.35 -13L3.25 8L2.21 17Q9.52 25 0 31.4Q-9.52 25 -2.21 17L-3.25 8L-5.35 -13Q-2.38 -22 -2.1 -27L-1.59 -62L-4.8 -72Z':
    'M0 -47.46L8.74 -32L4 -24L3.2 8L0 18L-3.2 8L-4 -24L-8.74 -32Z'
  return rotate(d,shove(.91,1.2,path(lance,'#7e3d41'),0,1,.34)+path(lance,'@leafShadow',night,1.31)
    +path(long?'M0 -80L3.46 -72L0 -65L-3.46 -72Z':'M0 -44L6.5 -32L0 -26L-6.5 -32Z',gold,ink,.8)
    +stroke(long?'M-.31 -62L-.77 -25L-2.36 -14':'M0 -25V-12',gold,1.35)
    +(long?jewel(0,-72,3.62)+round(0,23.2,3.43,gold,ink,.783):''))
}
export function dial(w:Whale){
  const {v,t,awake:a}=w
  const q=keeperTime(t),front=(d:number,art:string,label:string)=>seat(v,add(bell,[0,0,d]),art,label)
  const c=op('#70f6eb','#ffef86',q.latch)
  const iron=round(0,0,141,'@india',night,3.21)+rim(135.5,gold,2.2)
    +repeat(24,j=>rotate(j*15,round(0,-130,2.13,j%3?gold:c)+path('M5 -129L14 -128L9 -126Z',gold)))
    +wheel(128.92,68,12,-8.21*7*q.warp+t*.013,gold,deep,1.62)
    +round(0,0,115,'@leafShadow',ink,2.63)+rim(112,gold,3.03)
  const f=round(0,0,106.5,'@gold',deep,1.12)
    +round(0,0,102,'@india',night,1.53)
    +repeat(12,i=>rotate(i*30,stroke(arc(96,-12.4,12.4),gold,.93)+jewel(0,-96.1,i%3===0?4.87:2.71,q.latch)))
    +rim(88.7,gold,3.4)+round(0,0,86.8,'@faceDawn',deep,1.32)
    +rim(82.4,'#9e4e3d',.872)+rim(68.1,'#8f4336',.656)
    +repeat(60,i=>rotate(i*6,path(i%5?'M-.646 -79.6H.646L.33 -74.75H-.33Z':'M-2.633 -79.86L0 -69L2.633 -79.86Z',i%5?ink:deep)))
    +numerals()+rim(50.54,'#b87550',.63)+rim(47.71,'#aa5245',.38)
    +repeat(12,i=>rotate(i*30,path('M0 -45Q6 -26 20 -15Q10 -9 0 -20Q-10 -9 -20 -15Q-6 -26 0 -45Z','none','#b66640',.49,.65)))
    +round(0,0,28.34,'@well',gold,1.633)+wheel(25.7,25,6,55*q.warp,edge,night,.633)
    +wheel(17,12,4,-91*q.warp-49*q.sec,gold,night,.762)
  const pivot=arm(false,q.hour)+arm(true,q.minute)
    +round(0,0,9.22,edge,deep,1.38)+jewel(0,0,7.72,a)
  const notch=polar(72,q.minute)
  const hot=Math.max(pulse(t,333,4,15),pulse(t,367,5,17),ease(t,759,767))
  const light=round(...notch,22,'@yellowbeam',undefined,0,hot*.691)
    +star(...notch,10.6,pearl,hot)
    +round(0,0,143,'@bloom',undefined,0,.83*pulse(t,782,8,18))
    +repeat(12,i=>rotate(i*30,round(0,-97,16,'@bloom',undefined,0,ease(t,767+i*.997,777+i*.997)*.93)))
  return group('hour-engine',front(-14,iron,'escapement')+front(0,f,'face')+front(21,pivot+light,'pivots'))
}
