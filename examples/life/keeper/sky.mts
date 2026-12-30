/** Sky over the other bank. The same low sun moves from behind
 * violet cloud into a clear belt between the two decks. */
import {type Frame,departing,foreground} from './timeline.mts'
import {type P,op,repeat,stream,group,shove,rotate,rim,stroke,path,round,oval,star,rect,glow,linear,radial,pt,
  sample,ease,pearl,azure,lightBlue,milk,curve,band,soft} from './paper.mts'
export function air(f:Frame){
  const {t,id,u,d}=f
  const long=departing(id),close=foreground(id),a=id==='arrival',high=id==='fountain',pan=id==='roofs'||id==='flight'
  const night=1-ease(t,767,995),day=1-night,red=soft(t,775,863,933,1068)
  const rose=ease(t,788,928)
  const z=long?1.071-.068*u:high?1.17-.184*u:a?1+.897*ease(t,101,150):close?1.864:1.13
  const mov=(f.angle-(a||long||close?d.orbit:0))*6.37
  const dx=pan?(u-.5)*(id==='roofs'?-511:589):long?-92*u:close?mov:a?mov-68:56*u
  const h=long?(id==='morning'?707:702)-u*29:a?675-239*ease(t,81,149):high?695:close?708-23*u:pan?622:717
  const x=(id==='morning'?672:long?1391:a?1713:high?1652:close?933:1348)+dx*.491
  const y=h-135*day+71*night+24*Math.sin(t*.032)
  return {t,long,close,a,high,pan,night,day,red,rose,z,dx,h,x,y}
}
type Air=ReturnType<typeof air>
export function skyline(f:Frame){
  const {day:d,red:r}=air(f)
  const color=(a:string,b:string,c:string)=>op(op(a,b,d),c,.874*r)
  return linear('firmanent',[[0,color('#090f39','#1d6eb2','#342966')],[.26,color('#223171','#4fbdd2','#7160a3')],
      [.428,color('#675095','#a3e4d8','#da809f')],[.566,color('#b65d8a','#ffefbd','#ffac6a')],
      [.673,color('#f78d75','#ffc478','#fff0a8')],[.748,color('#ffb473','#ff946b','#f59e6e')],[1,color('#442d71','#886dbf','#573678')]])
    +linear('updraft',[[0,'#74f9eb',0],[.2,'#50e8ea',.099],[.46,'#36d7db',.198],[.889,'#64eae4',.335],[1,'#aefff0',.52]])
    +linear('wisps',[[0,'#fdf2af',0],[.161,'#ffa875',.23],[.58,'#ffbdd0',.447],[1,'#ffd4a1',0]],1,0)
    +radial('shineSun',[[0,'#fffde0',1],[.14,'#fffbb4',.948],[.234,'#ffd071',.606],[.52,'#ff966a',.38],[.785,'#ff826b',.126],[1,'#ff8750',0]])
    +linear('upperPearl',[[0,'#c5fff9'],[.53,'#fffbd5'],[1,'#ffab94']])
    +linear('deckA',[[0,color('#ffc087','#fff5c4','#ffedc0')],[.084,color('#ff8f85','#ffd290','#ffcb7e')],[.336,color('#ba5c86','#ff987b','#dc6276')],[1,color('#664687','#b9709c','#783c7d')]])
    +linear('deckB',[[0,color('#e27a87','#fbac87','#ff9671')],[.167,color('#994b85','#f08a70','#c65177')],[.51,color('#553878','#b8628f','#853773')],[.821,color('#392869','#5d66a9','#503076')],[1,color('#222567','#326fa6','#2f3c7a')]],.102,1)
    +linear('deckC',[[0,color('#ffb67e','#fff6c2','#ffcd80')],[.033,color('#ce6592','#ffb077','#ff797b')],[.127,color('#683d82','#e27589','#c2456d')],[.352,color('#362b64','#87639d','#622a67')],[1,color('#11143c','#406495','#35255c')]],.098,.856)
    +linear('deckD',[[0,color('#b55783','#ff8a67','#ff7d71')],[.27,color('#6f357a','#b25473','#b64268')],[1,color('#352363','#685985','#613064')]])
    +linear('feathermist',[[0,'#ffe6b1',.784],[.413,'#fd8ca0',.46],[.76,'#af67bc',.19],[1,'#594e97',0]],.26,.943)
    +linear('riverbelow',[[0,'#ffc1a1'],[.344,color('#d5648b','#ec9b9a','#df697d')],[.698,color('#684380','#c56f9e','#984d84')],[1,color('#322358','#4f5186','#3b2b67')]])
    +linear('gapLight',[[0,'#fff9dc',.042],[.26,'#ffe394',.72],[.51,'#fff5d2'],[.78,'#ffe4af',.57],[1,'#ffcf96',0]],1,0)
    +linear('ray6',[[0,'#7ae2ec',0],[.426,'#ffebac',.11],[1,'#fff3bb',.72]],.2,1)
    +linear('pour',[[0,'#f3ffff',.923],[.084,'#81f7f7',.838],[.46,'#89dff9',.713],[.79,'#9b83e2',.315],[1,'#cb71d3',0]])
    +linear('host',[[0,color('#533b7f','#19739c','#6a3072')],[.38,color('#513375','#eb7770','#9e436b')],[1,color('#ff917e','#ffd599','#ffb16e')]])
    +radial('iris6',[[0,'#170823',0],[.337,'#17082c',0],[.764,'#17082c',.043],[.971,'#0c0929',.224],[1,'#090838',.274]],.493,.497,.719)
    +glow('moonpool','#62ebef')+glow('amber6','#ffd290')+glow('siren6','#fc768a')+glow('halo6','#ccdbff')
}
function morning(m:Air){
  const {x,y,day,t,red}=m
  const sun=round(0,0,728+day*177,'@shineSun',undefined,0,.244+.711*day)
    +oval(0,-9,871,141,'@shineSun',.132+.412*day)
  const fan=repeat(36,i=>{
    const g=Math.sin(13.742*i)**2,w=12+g*69
    return rotate(-119+7.04*i+4.418*Math.sin(t*.012+i*.05),path('M-3 0L'+pt(-w,-1003)+'L'+pt(w,-1003)+'L4 0Z','@ray6',undefined,0,.056+g*.27))
  })
  const r=132+32*red
  const ball=round(0,0,r,'#fffde2')+rim(r+6.4,pearl,2.72)+rim(r+20,pearl,1.094,.568)
    +rim(r+74,'#ffefb4',1.191,.622)+rim(r+68,'#ffffcb',.652,.536)+rim(r+143,pearl,.967,.697)
    +repeat(36,i=>rotate(10*i+t*.099,i%3?
      stroke('M0 -223V-216',milk,1.6,.981):star(0,-224,9.15,pearl)))
  return shove(x,y,sun+group('sunbeams',fan,'',.156+.567*day)+shove(0,0,ball,0,.633+day*.47,ease(t,791,906)))
}
function almanac(m:Air){
  const {t,long,close,dx,h,night,pan,a}=m
  const x=(long?1594:pan?594:close?211:a?1022:1717)+dx*.41,y=(long?201:pan?169:a?149:163)+12*Math.sin(t*.016)
  const r=close?53:long?86:a?79:64
  const cres=path('M16 -75 A77 77 0 1 0 66 39 C6 60 -46 -19 16 -75Z','@upperPearl',milk,.597)
    +star(18,-15,19,pearl)+star(46,6,9,pearl)+star(2,11,5.1,lightBlue)
  const orbit=repeat(5,i=>rim(92+11*i+14*i*i,i===0?pearl:lightBlue,i===0?1.14:.638,.411-i*.051))
    +repeat(48,i=>rotate(i*7.5+.212*t,stroke(i%4?'M0 -117L0 -114':'M0 -119L0 -110',pearl,i%4?.77:1.46,.381)+
      (i%12?'':star(0,-117,9.4,pearl,.862))))
  const chart=repeat(3,i=>rotate([-64,26,75][i]!+t*.019,
    oval(0,0,109,688+i*152,'none',.153,lightBlue,1.13)+round(0,-110,7,'none',pearl,1.274,.543)))
  const moon=round(x,y,r*4.91,'@moonpool',undefined,0,.35)+shove(x,y,chart+orbit+cres,-18+t*.019,r/77)
  const rnd=stream(4805)
  const stars=repeat(432,i=>{
    const px=rnd()*2360-205+dx*.218,py=rnd()*h*1.08
    const high=1-.784*(py/h)**1.64
    const a=(.22+rnd()*.68)*high,big=i%14===0,s=big?4+rnd()*10:.433+2.23*rnd()**3
    const v=1-.677*Math.sin(.058*t+i*5.441)**2
    return big?round(px,py,s*4.65,'@halo6',undefined,0,v*.397)+star(px,py,s,i%3?pearl:azure,v,.75):
      round(px,py,s,i%3?lightBlue:milk,undefined,0,a*v)
  })
  return group('moon-and-navigation',stars+moon,'',night*(close?.361:m.high?.156:.994))
}
function currents(m:Air){
  const {t,dx,night,close}=m
  return group('great-current',repeat(4,j=>{
    const y=139+j*37+47*Math.sin(j+t*.012)
    const a=sample(54,u=>[-338+u*2664+dx*.48,y-8*u*j-286*Math.sin(u*3.73-3.03+t*.008+j*.178)
      -98*u+92*Math.sin(u*8.19+j*.179-.004*t)] as P)
    const b=a.map(([x,y],i)=>[x-57,y-173-69*Math.sin(i*.081+j)] as P)
    return path(band(a,b),'@updraft',undefined,0,.319)+stroke(curve(a),azure,.914,.28)
  }),'',night*(close?.29:.83))
}
export function upper(f:Frame){
  const m=air(f),{h,dx}=m,r=stream(786)
  const high=repeat(33,()=>{
    const x=-300+r()*2400+dx*.617,y=66+r()*(h-103),w=163+r()*587,q=3+r()**2*32
    return shove(x,y,path('M-177 0Q-70 3 6 -1 Q63 -5 227 1 Q109 6 16 3 Q-55 8 -177 0Z','@wisps'),-1.23+1.678*r(),w/400,.136+.29*r(),q/9)
  })
  const haze=oval(1204,h+78,1400,372,'@siren6',.618)+oval(620,h+17,1533,236,'@amber6',.461)
  return rect(0,0,1920,1080,'@firmanent')+currents(m)+almanac(m)+high+haze+morning(m)
}
