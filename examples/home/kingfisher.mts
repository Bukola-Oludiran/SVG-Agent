/** Pip. The chest carries the escapement. The shutter closes on the
 * iris. The lower mandible pivots separately from the entire cranium. */
import {type Pt, ink,gloss,at,n,clip,smooth,fill,line,weight,offset,spot,ribbon,spline,mix,mask,span,star,alpha,group,fx,trans,turn,mul,diff,midnight,brass,gold,polar} from './pen.mts'
import {glint,glass,rivet,leather,dark} from './copper.mts'
import {jet,orange,night} from './tailor.mts'
const fire='url(#fire)',lake='url(#lake)',azure='url(#enamel)',pearl='url(#ivory)',golden='url(#polish)',film='url(#feather)'
export const shad='#0a1a35',shine='#96fff2'
export function crest(){
 const top=fill('M-35 29Q35 -28 73 -111C80 -66 62 -17 -10 9L0 20Z',orange,2.1)
 const plume=fill('M-25 4C27 -38 58 -15 99 -89C91 -33 78 -2 -6 16L-22 24Z',film,2.4)
 const last=fill('M-15 7C50 -8 94 -56 118 -51Q102 -49 84 -20Q68 11 6 13Q-15 39 -31 33Z',lake,2.1)
 return top+fx(weight([[-15,3],[35,-42],[62,-83]],2.73,'#e65634'))+plume+last+fill('M13 6Q56 -10 99 -45Q81 -25 69 -9Q36 5 13 6Z',brass)+fx(line('M-13 -3Q56 -35 75 -55M30 8Q66 4 80 -14',2,shine))
}
export function eyeDisc(detail=1,shape=1){
 const outer=spot([0,0],32.5,gold,2.75)+spot([0,0],29,'url(#steel)',2)+spot([0,0],25,'url(#polish)',1.7)+spot([0,0],22.8,'#ffda89',1.3)
 let glassy=spot([-3,-1.7],20.2,'url(#iris)',1.44,ink,20.65)
 glassy+=spot([-6,-2],13.4,'#0e0d21')+fx(fill('M-15 10Q4 22 14 1Q10 18 1 17Q-9 19 -15 10Z','#47bdb6')+spot([-10,-9],5.2,'#ffffec')+spot([-4,1],2.1,gloss))
 if(detail>.75)glassy+=fx(weight([[3,-19],[12,-14],[15,-5]],2.2,'#bce2e7'))
 const goldLid=fill('M-22 5Q-24 -21 -3 -23Q14 -24 21 -7Q23 -3 22 3Q-5 -9 -22 5Z',orange,1.8)
 const rest=spot([0,0],22.5,golden,1.36)+weight([[-19,6],[-10,.8],[1,.1],[13,3],[21,9]],3.31)
 const spec=fx(weight([[-21,-21],[-13,-27],[0,-30],[13,-27]],3,gloss)+spot([-29,1],2.13,'#fffbd7'))
 return group('iris-case',outer+group('pip-shutter',group('pip-alert',glassy)+group('pip-half',glassy+goldLid,'',alpha(0))+group('pip-dream',rest+fx(weight([[-16,-8],[-11,-15],[3,-18]],2,gloss)),'',alpha(0)))+spec,trans([-23,-26],0,shape))
}
export function bill(){
 // The cutting edges register at the tip. Opening exposes a dark throat,
 // with a restrained red edge on the lower jaw.
 const hinge:Pt=[-54,-5]
 let lower=fill('M-103 3C-62 15 -13 33 -1 17Q9 8 2 -2L-64 -14Z',golden,2.4)
 lower+=fill('M-95 4Q-26 17 -4 5Q-37 10 -85 1Z','#652236')
 lower+=fx(weight([[-72,10],[-43,17],[-17,20],[-8,17]],1.82,gloss))
 const upper=fill('M-157 -2C-121 -25 -97 -38 -73 -36Q-48 -35 -48 -11Q-49 6 -78 3Q-119 3 -157 -2Z',orange,2.55)
 const linework=fill('M-157 -2Q-114 -7 -88 -14Q-62 -20 -54 -11Q-87 7 -157 -2Z',leather)+line('M-156 -2Q-110 3 -68 -2Q-55 -2 -49 -6',2.4)+spot([-75,-25],3.7,'#7e352f',0,'',1.64)
 const flash=fx(fill('M-146 -7C-121 -23 -94 -32 -85 -30C-92 -25 -116 -20 -146 -7Z',gloss)+line('M-86 -28L-83 -29M-80 -33Q-66 -36 -58 -26',2.21,gloss))
 return group('lower-bill',lower,trans(hinge))+group('upper-bill',upper+linework+flash)
}
export function skull(detail=1,shape=1){
 const fin=fill('M-4 -14Q47 -29 88 -39Q94 -2 42 21L57 20Q35 53 -13 52Q-47 56 -58 12Z',fire,2.96)
 const bib=fill('M-57 -4Q-32 -15 -7 2C13 10 38 18 61 9Q42 25 19 24Q25 30 30 34Q-5 56 -42 34Q-63 17 -57 -4Z',pearl,1.73)
 const mask=fill('M-73 -21Q-72 -80 -8 -89C29 -98 49 -72 73 -61L90 -69Q92 -45 59 -32L74 -28Q39 -1 13 -1Q-2 18 -25 15Z',lake,3)
 const crown=fill('M-74 -19C-74 -44 -63 -75 -26 -89Q17 -106 44 -76Q67 -59 83 -63Q75 -45 57 -43Q14 -36 -7 -44Q-43 -55 -74 -19Z',azure,2.62)
 const flash=fx(fill('M-65 -48Q-28 -104 9 -85Q-17 -89 -23 -75Q-36 -79 -65 -48Z','#84ffe5',0,ink,alpha(.77))+line('M-57 -68Q-19 -108 32 -82',2.52,gloss))
 const face=fill('M-67 -13L-51 -33Q-34 -64 -4 -51Q41 -30 74 -44Q60 -25 35 -22Q32 -13 -12 6Q-47 22 -67 -13Z',jet,1.87)+fill('M-9 -10Q21 -26 65 -30Q46 -22 25 -17Q18 -9 -4 -3Z',brass)
 let dots=''
 const count=detail<.78?3:6
 for(let j=0;j<count;j++){
   const u=j/(count-1),x=-42+63*u,y=-60-10*Math.sin(u*3.1)
   dots+=group('',fill('M-4 1Q-2 -4 5 -2Q3 4 -4 1Z',j%2?gloss:'#70f7dc'),trans([x,y],-33+u*48,.78+.25*Math.sin(u*3.14)))
 }
 const chin=fx(weight([[-39,25],[-13,33],[5,24]],2.76,gloss)+weight([[9,27],[37,15],[61,-3]],2.7,'#fca147'))
 return fin+bib+group('crest',crest(),trans([18,-58],0,1+.43*(shape-1),1+.27*(shape-1)))+mask+crown+flash+face+dots+chin+eyeDisc(detail,shape)+rivet([21,-29],8.8)+bill()
}
export function claws(i:number){
 const base=fill('M-25 8Q-25 -4 -16 -6Q-13 -13 -4 -11Q9 -17 15 -7Q24 -6 24 7Q19 -1 13 0Q6 0 -1 -2L-14 0Q-21 0 -25 8Z',golden,1.96)
 const toes=fill('M-15 8Q-18 2 -14 -3Q-11 -7 -8 -7Q-12 -3 -15 8M6 -5Q16 -4 14 8Q10 1 6 -5Z',brass,1.45)
 return base+toes+fx(line('M-19 -4L-12 -8M4 -10L11 -7',1.83,gloss))+spot([0,-6],2.52,glint,1.1)
}
export function cog(r:number,teeth:number){
 let a=''
 for(let i=0;i<teeth;i++){
   const t=2*Math.PI/teeth
   const row=([0,.19,.23,.69,.73] as number[]).map((v,k)=>polar((i+v)*t,k===2||k===3?r:r*.83))
   a+=row.map(q=>at(q)).join(' ')+' '
 }
 const ch=fill('M'+a+'Z',gold,1.3)
 return ch+spot([0,0],r*.624,dark,1.25)+span(2,t=>line('M'+at(polar(t*2*Math.PI*.66,r*.64))+'L0 0',r*.17,brass)).join('')+spot([0,0],.23*r,gold,1.42)
}
export function clock(detail=1){
 let ring=spot([0,0],49.7,dark,2.8)+spot([0,0],45.8,glint,1.84)+spot([0,0],41,'#32192f',1.5)+spot([0,0],36.4,'url(#iris)',1.65,'#ffb04f')
 for(let i=0;i<12;i++)ring+=i%3?line('M'+at(polar(i*Math.PI/6,45))+'L'+at(polar(i*Math.PI/6,41)),1.94,ink):spot(polar(i*Math.PI/6,42),3.4,gold,1.9)
 let hand=spot([0,0],29,'#173147',1.85,'#eda245')
 for(let i=0;i<6;i++)hand+=group('',fill('M-6 -8Q-13 -24 0 -28Q12 -24 7 -6L-2 0Z',i%2?glass:brass,1.74), 'rotate('+(60*i)+')')
 const gem=spot([0,0],15.3,dark,2)+spot([0,0],12.5,'url(#fire)')+group('heart-spark',star([0,0],26,'#ffcf49')+star([0,0],17,gloss,.5))
 const halo=group('heartfire',fx(spot([0,0],64,'url(#heartlight)',0,'',64,alpha(.69))+star([0,0],19,'#ffffd5')))
 return group('heart',ring+group('watch-spring',hand)+gem+halo+fx(weight([[-40,-21],[-23,-39],[-5,-45],[13,-44]],2.83,'#fffabd')),trans([-48,-95]))
}
export function hull(detail=1,escapement?:string){
 const shell=fill('M-105 -96Q-111 -162 -31 -186C39 -205 114 -145 190 -91C134 -81 123 -38 68 -30C21 -11 -95 -16 -105 -96Z','url(#frame)',2.93)
 let chest=fill('M-98 -114C-85 -163 -60 -186 -2 -177Q39 -179 91 -149Q79 -113 84 -74C61 -23 -62 -9 -89 -68Z',dark,2.45)
 chest+=fill('M-95 -80Q-69 -24 -5 -28Q60 -28 114 -74Q101 -49 38 -25Q-55 -9 -95 -80Z',pearl,1.74)
 chest+=line('M-96 -123Q-61 -216 72 -146M72 -47Q98 -58 110 -81',3.3,glint)
 chest+=fx(weight([[-84,-61],[-50,-38],[-13,-31],[11,-32]],2.07,gloss))
 const teeth=group('hull-wheel',cog(26,11),trans([18,-69]))+group('hull-ratchet',cog(17,8),trans([-6,-116]))
 const cover=fill('M11 -167Q45 -187 88 -160Q152 -117 178 -118L166 -107Q126 -87 127 -78Q84 -37 41 -41L60 -57L45 -60Z',lake,2.23)
 const rim=fill('M-100 -124Q-93 -150 -82 -164Q-52 -153 -42 -174Q-10 -168 31 -148Q21 -130 -18 -132L-9 -126L-60 -127Z',pearl,2.3)
 return shell+chest+teeth+cover+rim+(escapement??clock(detail))
}
