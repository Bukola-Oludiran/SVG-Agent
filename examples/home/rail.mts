/** Cast iron return balcony. The six resonators hang in the upper right.
 * Keep their motion small until the terminal chime. */
import {type Pt,n,at,fill,spot,line,alpha,group,grad,weight,trans,star} from './pen.mts'
import {paint,haze} from './horizon.mts'
const dark='#241932',plum='#4a2c45',iron='url(#wrought)',metal='url(#rail-gild)',flash='#ffbc68'
export const railPaint=[
 grad('wrought',['201832','2a1830','573048','3c223a','24192e'],[0,.1,1,.81]),
 grad('rail-gild',['6d3650','ffb15c','ffa65b','8a4850','3e1e3b'],[.18,0,.61,.99]),
 grad('posts',['210e29','42223b','71354a','41203c','2a172f','17152e'],[0,0,1,0]),
 grad('dusk-shadow',['c16b61','75405b','4c2947','341d38'],[.4,.15,.43,1]),
].join('')
function bay(){
 let x=line('M0 -6V164M86 -4V164',7.7,dark)+line('M-2 0V164M84 0V164',1.55,'#bc6b57')
 x+=line('M0 4C0 45 0 98 43 133C86 98 86 45 86 4M4 129Q16 128 36 158M82 129Q68 129 50 158',6.6,dark)
 x+=line('M-3 22Q-3 97 43 135M89 35Q86 94 61 114',1.8,'#c96752')
 x+=fill('M43 104L56 126L43 148L30 126Z',metal,3.1,dark)
 x+=fill('M43 111L49 126L43 139L37 126Z',dark)
 x+=fill('M43 0L52 8L43 33L34 8Z',iron,2.3,dark)
 return x
}
export function railing(){
 let x=fill('M0 909H1920V936H0Z',dark)
 const b=bay()
 for(let i=0;i<23;i++)x+=group('',b,trans([-29+i*86,939]))
 x+=fill('M0 905H1920V930H0Z',iron)+line('M0 907H1920',4.6,'#de8056')+line('M0 916H1920',2.65,'#99504f')
 for(const [i,u] of [34,491,888,1801].entries()){ 
   const ball=spot([0,-34],16.4,iron,3.3,dark)+spot([-3,-45],6.7,metal,0,'',2.6)
   const base=fill('M-22 177V18L-27 14V0L-13 -16V-28H14V-16L29 1V15L22 18V177Z',paint('posts'),3.6,dark)
   const trim=line('M-28 -3H26M-27 10H26M-20 29H20M-19 38H19',4.25,metal)+line('M-15 48V160M14 47V160',3,'#9d5150')
   x+=group('picket-'+i,ball+base+trim,trans([u,909]))
 }
 return group('rail',x)
}
function frame(){
 let arch=fill('M-8 -6V1121H70V380C92 9 384 -3 778 -102V-130H-8Z',dark)
 arch+=fill('M-3 1087V396L9 375L13 242H58L70 282V1089Z',paint('posts'))
 arch+=line('M57 1091V355M21 1092V327',4.7,'#7b4050')
 arch+=line('M63 1088V381Q61 46 565 -36',23.4,dark)
 arch+=line('M71 1088V381Q64 53 548 -28',5.37,'#e58650')
 arch+=line('M88 228C154 -15 351 76 598 -107',21.84,dark)
 arch+=line('M96 231C161 -14 360 75 598 -107',3.91,metal)
 arch+=line('M48 185Q159 -4 294 13C335 23 340 69 296 84C259 93 250 63 264 48Q280 36 299 54M118 167Q187 137 190 59',13,dark)
 arch+=line('M48 185Q159 -4 294 13C335 23 340 69 296 84C259 93 250 63 264 48Q280 36 299 54M118 167Q187 137 190 59',3.35,'#965052')
 const inlay=fill('M0 -36Q8 -17 28 -6Q8 6 0 30Q-5 6 -27 -6Q-7 -18 0 -36Z',metal,3,dark)+spot([0,-5],8,dark)
 arch+=group('',inlay,trans([193,68],35,1.06))
 arch+=fill('M0 213H112L101 240L77 252L74 299L55 332V364H10L-6 337Z',iron,4.2,dark)
 for(const [w,y] of [[116,214],[105,231],[86,259],[76,296],[74,329],[77,355],[78,741],[75,759],[89,879]])arch+=line('M-4 '+y+'H'+w,11,dark)+line('M-4 '+y+'H'+w,3.6,metal)
 arch+=line('M22 365V698Q18 740 46 746M50 367V646',6.3,dark)
 arch+=group('',inlay,trans([35,681],0,1.05))
 return arch
}
export function pin(i:number):Pt{
 const x=1596+i*24,y=14+.21*(x-1596)+.00052*(x-1596)**2
 return [x,y]
}
export function chimes(){
 let t=''
 for(let i=0;i<6;i++){
   const [x,y]=pin(i)
   const size=[91,134,102,151,122,87][i]
   const tube=line('M0 0V40',1.86,dark)+fill('M-4.3 33L4.3 33L4.3 '+size+'L0 '+(size+5)+'L-4.3 '+size+'Z',metal,1.79,dark)+line('M-2 39V'+(size-8),1.6,'#ffd17c')+spot([0,size+14],4.53,dark)
   t+=group('resonator-'+i,tube,trans([x,y],-.76+i*.38))
 }
 return group('resonators',t)
}
export function arcade(){
 const side=frame()
 return group('iron',group('west-wing',side)+group('east-wing',side,trans([1920,0],0,-1,1)))
}
export function cables(){
 const d='M-20 308C162 552 391 593 596 435M1545 568Q1651 675 1935 227M1545 573Q1650 659 1937 282M-34 363Q107 664 457 642'
 return group('lines',line(d,3.5,'#513354')+line('M1545 584Q1649 673 1933 351',1.8,'#743c59'),'',alpha(.46))
}
