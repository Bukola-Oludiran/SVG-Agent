/** The night garden at the edge of the observatory. Dark, close
 * foliage frames the seat, leaving clear space around the boot print. */
import type {Frame} from './scene.mts'
import {pt,milk,sun,linear,radial,stroke,path,round,
  shove,group,repeat,rotate,stream,polar} from './ink.mts'
export const gardenDefs=()=>
  linear('fern',[[0,'#469da2'],[.26,'#146780'],[.632,'#10355f'],[1,'#121332']],.175,.96)
  +linear('fern-cool',[[0,'#2395a4'],[.31,'#12577a'],[.673,'#173160'],[1,'#13122d']],.17,1)
  +linear('fern-night',[[0,'#184464'],[.592,'#131d42'],[1,'#0c1029']],.34,.936)
  +linear('vein',[[0,'#7af2d2'],[.263,'#257e8a'],[1,'#212149']],.32,1)
  +linear('calyx',[[0,'#ffc65f'],[.117,'#dc5160'],[.472,'#a51d4d'],[.78,'#701440'],[1,'#44203d']],.146,.958)
  +linear('petal',[[0,'#ffcf78'],[.07,'#f6754d'],[.33,'#d13947'],[.588,'#af203e'],[.789,'#ec4d32'],[1,'#ffab48']],.482,.931)
  +linear('tulip',[[0,'#ffe56c'],[.21,'#f58c34'],[.491,'#de3432'],[.88,'#89233d'],[1,'#45182b']],.243,.943)
  +radial('pollen',[[0,'#fffee6'],[.2,'#ffe460'],[.57,'#ff8e2e'],[1,'#ff672e',0]])
const blue='#0c1835',wine='#661735'
function leaf(n:number){
  const dy=n%3===2?'@fern':n%3===1?'@fern-cool':'@fern-night'
  const s=n%3===0
  return path('M0 0C4 -21 -12 -31 -17 -56C-21 -71 -16 -98 19 -128 C7 -94 31 -77 26 -50 C23 -34 6 -14 0 0Z',dy,blue,1.72)
    +path('M1 -4C8 -46 -5 -72 19 -127 C8 -94 31 -77 25 -50Q23 -37 1 -4Z',s?'#10142f':'#122750',undefined,0,.672)
    +path('M0 0Q4 -15 4 -43 Q2 -91 18 -127Q4 -82 6 -47 Q5 -21 0 0Z',s?'#185271':'@vein')
    +path('M-18 -66 Q-18 -92 18 -127Q-9 -99 -18 -66Z',s?'#27778c':'#64c4bd')
    +(s?'':stroke('M4 -42Q1 -58 -12 -73M5 -53Q12 -56 20 -71M5 -69 Q1 -83 -4 -84','#348899',.88,.581))
}
function flower(seed:number){
  const base=round(0,0,25.43,'#591f49')+repeat(5,j=>rotate(72*j+24,
    path('M-4 -12Q-26 -20 -18 -30Q-12 -40 3 -44 Q24 -38 21 -25 Q19 -16 4 -4Z','@calyx',wine,1.16)))
  const petal=(i:number)=>path('M1 4C-4 2 -26 -10 -25 -24 Q-28 -44 -9 -52 L-7 -49 Q-2 -57 9 -53 Q26 -50 25 -33C33 -28 11 -11 1 4Z','@petal',wine,1.586)
    +path('M-23 -33 Q-16 -23 -4 -20Q-19 -29 -20 -40Q-8 -35 0 -26L-4 -42Q12 -22 22 -42 Q19 -20 8 -11 L1 -2Q-18 -11 -23 -33Z','#b3163e',undefined,0,.504)
    +path('M0 4Q0 -5 -11 -19Q-7 -15 -4 -14L-7 -26L0 -17L6 -32L7 -19L16 -23 Q10 -14 1 4Z',i%2?'#ffa43b':'#ff7132')
    +path('M-24 -27 Q-27 -44 -9 -51L-8 -48Q-3 -55 9 -52Q21 -48 22 -38Q16 -49 8 -50Q-1 -52 -8 -45 Q-16 -46 -24 -27Z','#ffc55a')
    +stroke('M12 -44 Q17 -38 15 -33M-14 -37L-11 -34','#ff9961',1.43)
  const petals=repeat(5,i=>rotate(72*i+seed*7.16,shove(0,0,petal(i),0,.884+.146*Math.cos(seed+i*3.93))))
  const threads=repeat(9,i=>{
    const [x,y]=polar(12+6*Math.sin(i*4.2+seed),i*40+seed*24)
    return stroke('M0 0 Q'+pt(x*.73,y*.35)+' '+pt(x,y),'#ffe294',1)
      +round(x,y,2.364,sun)+round(x-.6,y-1,1.04,'#fff7d2')
  })
  return base+petals+round(0,0,18.51,'@pollen')+threads+round(-.4,-1.5,3.34,milk)+round(-1,-4,21.36,'@white',undefined,0,.43)
}
function bud(){
  return path('M1 2C-33 -9 -19 -23 10 -56 Q14 -42 21 -29Q27 -11 1 2Z','@calyx',blue,1.88)
    +path('M0 -2Q-3 -24 10 -55Q9 -35 17 -26Q18 -14 0 -2Z','@tulip')
    +path('M2 4Q-11 4 -21 -22L-4 -11L-11 -29L3 -14L21 -23Q11 -1 2 4Z','@fern',blue,1.57)
    +stroke('M8 -51Q1 -43 -8 -31',sun,1.33)
}
export function border(seed:number,t:number,extent:number){
  const rng=stream(177*seed+13)
  const spray=repeat(24,i=>{
    const u=rng(),v=rng(),entry=i%4===0,y=entry?49-231*u:36-38*rng(),x=entry?-23:u*382-36
    const angle=entry?72-27*v:14+51*v-19*u
    const s=(.515+.725*rng())*(entry?1:1.54-u*.877)
    return shove(x,y,leaf(Math.floor(4*rng())),angle+Math.sin(i+t*.047)*1.2,(i%3===0?-1:1)*s*(.947+rng()*.425),1,s)
  })
  const plot=(x:number,y:number,d:number,k:number,n:number,open=true)=>{
    const stem=stroke('M'+pt(x+4,y+7)+'Q'+pt(x-48,y+71)+' '+pt(x-65,44),'#0b1c39',7)
    return stem+shove(x,y,open?flower(n):bud(),d+1.387*Math.sin(t*.055+n*1.417),k,1,k*.817)
  }
  const blossoms=seed%2?plot(46,-115,-14,1.13,1)+plot(138,-38,35,.685,3)+plot(111,-95,24,.807,9,false)
    +plot(266,-22,35,.457,2)+plot(211,-28,-8,.64,4,false)
    :plot(106,-72,36,1.41,2)+plot(62,-153,21,.714,3,false)+plot(197,-34,-12,.625,12)
      +plot(21,-35,-16,.88,6)+plot(247,-32,29,.655,7,false)
  const front=repeat(12,i=>{
    const u=rng()
    return shove(u*375-16,40,leaf(3),i*51+Math.sin(i*2.26+t*.046)*1.76,.77+rng()*.33,1,.45+rng()*.396)
  })
  return shove(0,0,spray+blossoms+front,0,extent)
}
export function bough(t:number){
  const arc='M-35 138 C10 36 107 12 195 -8Q286 -31 396 65'
  const stem=stroke(arc,blue,18)+stroke(arc,'#186076',4.17)
  const random=stream(7901)
  const leaves=repeat(21,i=>{
    const x=i*18.521,y=-7+.00168*(x-187)**2
    const s=(.701+.54*random())*(1.28-i*.033)
    const facing=i%3===1?66:114+random()*42
    return shove(x,y,leaf(i%5),facing+1.2*Math.cos(t*.057+i),s*(i%2?1:-1),1,s)
  })
  const hanging=repeat(4,i=>{
    const x=76+i*49.56,y=[101,75,89,59][i]!
    const shell=path('M-4 -26 Q-21 -22 -17 -8L-17 1L-7 -7L0 0L7 -7L19 -1L16 -9 Q16 -24 -4 -26Z','@tulip',wine,1.3)
    const amber=stroke('M1 -7V10M-6 -8L-8 5M6 -8L8 5',sun,1.178)
      +round(0,11,2.888,milk)+round(-8,5,1.94,sun)+round(8,5,1.94,sun)+round(0,12,32.19,'@bloom',undefined,0,.358)
    return shove(x,0,stroke('M0 -17Q-8 10 0 '+y,blue,4)+shove(0,y,shell+amber),5.8*Math.sin(.068*t+i),1.133-i*.091)
  })
  return stem+leaves+hanging
}
export function garden({t,lens,azimuth}:Frame){
  const k=(a:number,b:number,r:number,x:number)=>shove(x,1082,border(b,t,a),0,r,1,1)
  const wide=lens==='rise'||lens==='coda'
  const drift=azimuth*.86
  if(lens==='socket')return ''
  const corner=lens==='wind'||lens==='approach'
  const mass=wide?k(1.023,5,1,-31-drift)+k(1.36,4,-1,1941+drift)
    :corner?k(.799,7,1,-9-drift)
    :lens==='end'?k(.782,8,1,-57-drift)
    :lens==='portrait'?k(1.141,4,1,-29-drift)+k(1.146,9,-1,1936)
    :k(.761,6,-1,1937)
  const branch=lens==='chime'?'':lens==='portrait'?shove(1944,0,bough(t),0,-1.293,1,1.293)
    :shove((wide?-97:-112)-drift,wide?2:-24,bough(t),0,wide?1.13:.917)
  return group('night-garden',mass+branch)
}
