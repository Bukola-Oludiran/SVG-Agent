/** Fluted cloud banks above the river. The strongest light stays between
 * the two profiles. Paths are generated once, independent of the frame. */
import {type Pt,n,at,spot,fill,weight,spline,span,alpha,group,grad,line,trans,star} from './pen.mts'
import {radial} from './palette.mts'
export function random(seed:number){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export const paint=(id:string)=>'url(#'+id+')'
export const board=(c:string,a=1)=>fill('M-5 -5H1925V1085H-5Z',c,0,'',alpha(a))
export const haze=(x:number,y:number,w:number,h:number,name:string,amt=1)=>spot([x,y],w,paint(name),0,'',h,alpha(amt))
export const sun:Pt=[984,155]
export const airPaint=[
 grad('east',['687696','b18a9a','eca17e','ffc479','ffdd93','ef8667'],[.4,-.072,.57,.84]),
 grad('banners',['796890','e07f71','ffcf77','ffe5a5']),
 grad('drift',['664771','b76b77','fca278','ffe190']),
 grad('firelight',['fffcd2','fffde8','fff5ad']),
 grad('distance',['ffdc8d','e88e76','8a5071']),
 radial('air',['fffcde','ffdf86','ffc064','ffbf59','ffc364'].map((c,i)=>[c,[1,.88,.56,.18,0][i]])),
 radial('cloud-silk',[['ffe7a3',.81],['ffb975',.44],['ffc991',0]]),
 radial('wash',[['f98674',.63],['ed7d7b',.41],['c26b8f',0]]),
 radial('pale',[['fff6ce',.91],['ffe699',.39],['ffda88',0]]),
 radial('violet-air',[['6f547e',.74],['785e92',.59],['a6718a',0]]),
 radial('spark-air',[['ffffee',1],['fff4b6',.42],['ffca74',.12],['ffe29f',0]]),
 radial('dawn-star',[['fffced',1],['fffbd4',1],['fff6b1',.92],['ffea90',.58],['ffc782',0]]),
].join('')
function bank(x:number,y:number,w:number,h:number,seed:number,far:boolean){
 const randomValue=random(seed)
 const p=(u:number,v:number):Pt=>[x+w*u,y+h*v]
 const top:Pt[]=[],bottom:Pt[]=[]
 for(let j=0;j<15;j++){
   const t=j/14,v=Math.sin(Math.PI*t)**.8
   top.push(p(t,-v*(.44+randomValue()*.49)+.41*(1-t)))
   bottom.push(p(t,(.15+randomValue()*.16)*v+.41*(1-t)))
 }
 let d='M'+at(top[0])
 for(let i=1;i<top.length;i++){
   const a=top[i-1],b=top[i],hump=randomValue()**2*h*.24
   d+='C'+at([a[0]+w/43,a[1]-hump])+' '+at([b[0]-w/44,b[1]-hump])+' '+at(b)
 }
 d+=spline([...bottom].reverse(),1,'L')+'Z'
 let cloud=fill(d,paint(far?'banners':'drift'),0,'',alpha(.61))
 cloud+=weight(bottom,h*.058,'#fff1b1')
 cloud+=weight(top.slice(5,12),h*.052,'#ffa17b')
 for(let j=0;j<9;j++){
   const a=randomValue()*.91,t=randomValue()*.45,yy=(.4-a*.4)+.18+randomValue()*.46
   cloud+=weight([p(a-.12,yy),p(a,yy-.05),p(a+t,yy-.12),p(a+t*1.25,yy-.18)],
      h*(.025+randomValue()*.075),j%2?'#ffc587':'#ffebaa')
 }
 return group('',cloud,'',alpha(far?.42:.71))
}
export function horizon(){
 let sky=board(paint('east'))
 const rng=random(33061)
 for(let i=0;i<67;i++){
   const x=rng()*1960,y=rng()*602
   sky+=haze(x,y,160+rng()*455,38+rng()*167,['wash','violet-air','cloud-silk'][i%3],.12+rng()*.28)
 }
 sky+=bank(-181,230,731,90,120,true)+bank(1050,97,500,51,314,true)
 sky+=bank(1433,297,614,116,93,false)+bank(-160,443,964,124,331,false)
 sky+=bank(1166,442,977,71,334,true)+bank(185,144,713,75,263,true)
 sky+=bank(1566,468,483,75,16,false)+bank(762,571,428,37,712,true)
 for(let i=0;i<295;i++){
    const x=-120+2200*rng(),y=680*rng(),l=14+205*rng(),u=4*rng()
    const col=i%7===0?'#90516d':i%2?'#ffdd7e':'#fff2bb'
    sky+=group('',weight([[x,y],[x+.32*l,y-.02*l-u],[x+.76*l,y-.02*l-u],[x+l,y-.043*l-u]],.5+rng()*4,col),'',alpha(.038+.15*rng()))
 }
 const [x,y]=sun
 sky+=haze(x,y,908,862,'air',.94)+haze(x-31,y+121,494,441,'pale',.76)
 sky+=haze(x,y,260,260,'dawn-star',.94)
 sky+=spot(sun,56,paint('firelight'),0,'',56,alpha(.82))
 sky+=haze(x,y,137,137,'spark-air',.95)
 sky+=haze(x-14,y+16,580,6,'pale',.74)+haze(x-47,y+21,183,3,'pale',.94)
 return group('sky',sky)
}
