/** Enamel domes and lantern houses. Coordinates are measured from
 * the crown of the cornice. The foundation can vary with the hull. */
import {path,n,star,wheel,rotate,shove,linear,repeat,stroke,night,gold,pearl,milk,azure,oval,round,rim,rect,ease,
  pin,jewel} from './paper.mts'
export const roofs=()=>linear('turquoise',[[0,'#0a1f3b'],[.15,'#22658b'],[.246,'#10617d'],[.58,'#39c0b2'],[.723,'#8bd8c5'],[.732,'#34b5b9'],[1,'#178598']],1,.077)
 +linear('poppy',[[0,'#562144'],[.252,'#a32b4c'],[.442,'#e84c50'],[.72,'#ff945e'],[1,'#d14140']],1,.092)
 +linear('skyline',[[0,'#141330'],[.18,'#222455'],[.47,'#323269'],[.5,'#485795'],[1,'#252653']],1,.28)
 +linear('bone',[[0,'#39234a'],[.412,'#8e5972'],[.44,'#ffa565'],[1,'#fff3b5']],1,.014)
 +linear('lantern',[[0,'#ffe868'],[.26,'#fffdbe'],[.804,'#ffcc51'],[1,'#ec5642']])
 +linear('sleep',[[0,'#102046'],[.12,'#315f84'],[.773,'#3d7b99'],[1,'#161e4a']])
 +linear('bricks',[[0,'#554479'],[.32,'#1e2347'],[.797,'#362347'],[1,'#8f4244']])
 +linear('bridge-shadow',[[0,'#1b1d46'],[.637,'#202344'],[1,'#2e183a']])
export function lamp(x:number,y:number,w:number,h:number,on:number,roundTop=0){
 const left=n(-w*.5),right=n(w*.5),s=n(w*.68)
 const d=roundTop?'M'+left+' '+n(h)+'V'+s+' Q'+left+' 0 0 0 Q'+right+' 0 '+right+' '+s+'V'+n(h)+'Z':
   'M'+left+' '+n(h)+' V'+s+' L0 0 L'+right+' '+s+'V'+n(h)+'Z'
 return shove(x,y,path(d,'@sleep',night,w*.224)+path(d,'@lantern','none',0,on)
   +(on>.01?oval(0,h*.55,1.81*w,1.276*h,'@yellowbeam',on*.75):''))
}
function dome(c:string,j:number,k:number){
 const y=j===1?-41:-32
 const roof=j===1?'M-25 0C-36 -31 -7 -16 0 -41 C8 -17 33 -26 25 0Z':'M-26 0 C-25 -22 -8 -22 0 -32 C7 -22 26 -21 26 0Z'
 const rib=repeat(5,i=>stroke('M0 '+y+'Q'+(i-2)*8+' -18 '+(i-2)*10+' 0',gold,1.346,.84))
 const finial=stroke('M0 '+(y-17)+'V'+(y+6),gold,1.68)+pin(0,y,3.31,true)
 return path(roof,c,night,1.747)+rib+finial
   +repeat(7,i=>round((i-3)*6.69,-4,1.38,i%2?gold:milk))
   +star(0,y-13,6,milk,.6+.4*k)
}
export const cornice=(y:number,w=53)=>shove(0,y,rect(-w/2,-2.5,w,6.06,gold,night,1.13)+rect(-w/2-1,-3,w+2,2.98,'@bone',night,.82))
export function tower(t:number,i:number,k:number,type:number,h=122){
 const c=['@turquoise','@poppy','@gold','@skyline'][i%4]!
 const base=rect(-21,0,42,h,'@skyline',night,2)
   +rect(5,0,16,h,'@bone',undefined,0,0,.56)
   +repeat(2,j=>shove(j?18:-18,0,rect(-2,0,4,h,'@column')+rect(1,0,2,h,gold)))
 const windows=repeat(Math.min(6,Math.floor((h-1)/27)),row=>{
  const on=ease(k,.08*row,.57+row*.08)
  return shove(0,6+row*27,
    repeat(3,col=>lamp((col-1)*10.8,0,6.04,17,on,(i+col)%2))
    +stroke('M-20 20H21',gold,1.7)+stroke('M-20 22H22',night,1.37))
 })
 const crown=type<2?dome(c,type,k):path('M-28 1Q-4 -14 0 -81 Q5 -14 28 1Z',c,night,1.41)
   +path('M-19 -4L0 -76L0 1Z','#181635',undefined,0,.412)+stroke('M-22 0L0 -82L21 0M0 -88V4',gold,1.33)
   +pin(0,-78,3.1,true)+star(0,-87,7.65,milk,.81)
 const flares=repeat(2,j=>shove(j?22:-22,2,path('M-3 0L0 -14L3 0Z',gold,night,1.48)+star(0,-14,3.5,pearl)))
 const b=2.716*Math.sin(t*.159+i)
 const flag=type===3?path('M0 -85 Q-19 '+n(-82+b)+' -34 -93 L-27 -83 L-39 -79 Q-22 '+n(-72+b)+' 0 -76Z','@poppy',night,.88):''
 return base+windows+crown+flag+cornice(0)+flares
}
export function observatory(t:number,a:number,beacon=1){
 const k=ease(t,823,875)
 const banner=repeat(2,i=>{
   const s=i===1?1:-1
   return shove(65*s,-18,tower(t,i,a,2,143),0,.594)
 })
 const ring=shove(0,-80,rim(62,gold,1.637)+rim(68,gold,1.226)+rim(77,'#ffe675',.771)+
   wheel(58,45,6,-4-33*a,'@copper',night,1.045)+repeat(12,i=>rotate(i*30-30*k,jewel(0,-65,4.357,a)))
  +oval(0,0,104,104,'@bloom',.61*k))
 const lampHouse=shove(0,-69,rect(-27,0,54,86,'@bricks',night,1.79)+cornice(0,64)
   +dome('@gold',1,k)+repeat(3,i=>lamp((i-1)*15,7,10.3,40,a))+cornice(54,62)+cornice(56,57)
   +repeat(4,i=>rect(-24+i*15,4,2.73,48,gold)))
 const needle=stroke('M0 -100V-186',night,3.27)+stroke('M1 -99V-186',milk,1.19)+pin(0,-144,5.581,true)
  +path('M0 -178Q-1 -155 8 -152L0 -148L-8 -153Q0 -159 0 -178Z',gold,night,1)
  +star(0,-184,13,milk,beacon)+star(0,-184,36,pearl,k*beacon)
 const disk=shove(0,52,round(0,0,31,gold,night,2.025)+round(0,0,27,'@polish')+rim(24,gold,1.15)
  +rotate(24+157*k,repeat(8,i=>rotate(i*45,path('M0 -22L4 -6L0 0L-4 -6Z',i%2?gold:azure))))+jewel(0,0,7,a))
 return banner+ring+lampHouse+needle+shove(0,4,tower(t,0,a,0,99),0,1.625)+disk
}
