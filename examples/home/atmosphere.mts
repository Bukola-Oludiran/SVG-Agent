import {type Pose} from './block.mts'
import {type Pt,at,grad,n,fill,line,spot,alpha,group,star,polar,offset,trans} from './pen.mts'
import {radial} from './palette.mts'
import {haze,sun,paint,random,board} from './horizon.mts'
import {pin} from './rail.mts'
import {filmRows} from '../../src/motion/acting/sheets.ts'
import {smooth,clamp01,ramp,chart} from '../../src/motion/acting/score.ts'

const air=[
 radial('light-fall',[['fff9c4',.52],['ffd080',.18],['ffb16c',.067],['ffae6b',0]]),
 radial('corners',[['2b1635',0],['2b1635',0],['1e1636',.036],['231833',.163],['120f2f',.45]],[.51,.48,.68]),
 grad('apricot',['ffb54f','e76243','642744'],[.57,0,.6,1]),
 radial('aurora',[['fffed9',1],['fffbb3',.49],['ffb13b',.18],['f89124',.07],['ff801d',0]]),
 radial('distant-spark',[['fffbd5',.95],['fff7c1',.61],['ffe196',.5],['ffbd7c',.41],['ffda8a',0]]),
 radial('plane-spark',[['fff8c7',1],['fff9c5',.92],['ffea94',.41],['ffa65c',.17],['ffc867',0]]),
 '<linearGradient id="ray-taper" x1=".5" y1="0" x2=".5" y2="1"><stop offset="0" stop-color="#ffeb9b"/><stop offset=".36" stop-color="#fff7c2" stop-opacity=".58"/><stop offset="1" stop-color="#ffe98a" stop-opacity="0"/></linearGradient>'
].join('')
function shafts(){
 const rng=random(4221)
 let art=''
 for(let i=0;i<117;i++){
   const a=.38+2.47*rng(),width=.001+Math.pow(rng(),4)*.134
   const len=680+671*rng()
   const p=(angle:number,l:number)=>at(offset(sun,...polar(angle,l)))
   const d='M'+p(a,19)+'L'+p(a+width,len)+'L'+p(a-width*.69,len)+'Z'
   const strength=(i%7?.022:.044)*(.43+.7*rng())
   art+=fill(d,paint('ray-taper'),0,'',alpha(strength))
 }
 return group('rays',art+spot(sun,619,paint('light-fall'),0,'',573))
}
function pollen(i:number){
 const rng=random(1777+i*424)
 let m=''
 const count=[16,17,14,11,6,5][i]
 const size=[6,3,7,11,20,26][i]
 for(let j=0;j<count;j++){
   const x=-72+2154*rng(),y=-38+1266*rng(),r=size*(.28+.94*rng())
   if(x>391&&x<1489&&y>219&&y<712)continue
   const k=(''+i)
   m+=haze(x,y,r,r,(i<4?'plane-spark':'distant-spark'),i>=4?.09+.19*rng():.34+.56*rng())
   if(r>5&&r<9&&rng()>.54)m+=group('',star([x,y],r,'#fff8cb',.49),'',alpha(.81))
 }
 return group('dust-'+i,m)
}
function lantern(){
 const gap=group('flare',haze(0,0,93,87,'aurora',.86)+haze(0,0,178,167,'light-fall',.83)+star([0,0],44,'#fff3a1',.5)+star([0,0],26,'#fffbd7',.78))
 return gap
}
function touch(){
 let arc=''
 const rng=random(317)
 for(let i=0;i<8;i++){
    const a=rng()*1.41+.82,r=44+92*rng(),u=polar(a,r)
    arc+=haze(...u,7,7,'plane-spark',.87)
 }
 return group('contact-light',arc+haze(0,0,169,147,'aurora',.8)+haze(0,0,111,5,'spark-air',.67)+star([0,0],33,'#fff9dd',.67))
}
export function atmosphere(rows:Pose[]){
 const {channel,move,spin,build}=filmRows(rows,24)
 const f=(d:Pose)=>d.f/24
 const ring=(d:Pose,start:number,i:number)=>{
   const t=Math.max(0,(d.f-start-.48*i)/24)
   return Math.sin((10.9-.61*i)*t)*Math.exp(-2.95*t)
 }
 for(let i=0;i<6;i++){
    spin('resonator-'+i,pin(i),d=>.7*Math.sin(f(d)*2+.31*i)
       +ring(d,18,i)*3.9+ring(d,38,i)*1.9+ring(d,46,i)*2.3+ring(d,74,i)*4.8)
 }
 let seeds=''
 for(let i=0;i<6;i++){
   const name='dust-'+i
   seeds+=pollen(i)
   move(name,d=>[-f(d)*(9+3.9*i)-9*Math.sin(f(d)*.91+i)+18,(6+2*i)*(-f(d))+9*Math.sin(f(d)*1.44+i)])
   channel(name,'opacity',d=>.52+.33*Math.sin(f(d)*(1.67+.18*i)+2.24*i))
 }
 const glint=(t:number,at:number,r:number)=>Math.exp(-.5*((t-at)/r)**2)
 move('flare',d=>d.spark)
 channel('flare','opacity',d=>.04+.55*glint(d.f,38,1.42)+.68*glint(d.f,46,1.75)+.54*glint(d.f,74,3))
 move('contact-light',d=>d.nose)
 channel('contact-light','opacity',d=>.78*glint(d.f,74.8,1.3)+.15*glint(d.f,78,3.4))
 channel('rays','opacity',d=>.56+.1*Math.sin(f(d)*2.33)+.25*glint(d.f,76,7.72))
 const glare=haze(984,148,456,11,'spark-air',.36)+haze(981,167,265,310,'light-fall',.72)
 const art=group('sunlight',shafts()+glare+board(paint('apricot'),.037)+lantern()+touch()+seeds+board(paint('corners')))
 return {art,paint:air,tracks:build(391).motion.tracks}
}
