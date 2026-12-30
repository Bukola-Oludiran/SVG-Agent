/** Travelling shadows and rim lights are drawn in the window. The brass
 * scale carries six stations. The set and sky can be exposed separately. */
import {type P,arc,stroke,rim,path,rect,round,repeat,rotate,shove,group,star,ink,sun,milk,linear,radial,poly} from '../wind/ink.mts'
import {wheel,pin,jewel,leafMark,gold,edge} from '../wind/metal.mts'
import {border,bough} from '../wind/garden.mts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {clamp} from '../../../src/construction/space.ts'
import type {Frame} from './score.mts'
import {bells} from './timeline.mts'
import {twinkle,nightfall} from './sky.mts'

const ice='#b6fffe',purple='#171736'
export const stained=()=>linear('overlay-rib',[[0,'#141128'],[.26,'#2f2048'],[.47,'#683756'],[.65,'#3c2447'],[1,'#151331']],.723,.46)
  +linear('reed',[[0,'#dd9857'],[.16,'#ab4f45'],[.33,'#5b2846'],[.56,'#f27857'],[.752,'#ffcf67'],[1,'#7c3e46']],.626,.82)
  +linear('facet',[[0,'#fffdb1'],[.175,'#5ceacb'],[.497,'#0197bb'],[.772,'#205a96'],[1,'#703175']],.53,.874)
  +radial('edges',[[0,'#080022',0],[.519,'#210f30',0],[.688,'#160527',.059],[.831,'#130822',.194],[1,'#03081a',.592]],.502,.469,.711)
  +radial('reflex',[[0,'#eeffff',.933],[.167,'#68fba8',.76],[.441,'#52ffec',.134],[1,'#7fd5fa',0]])
function pendant(f:Frame,x:number,y:number,k:number,phase:number,slot:number){
  const {t}=f,l=y/k
  const lag=bells[slot]!
  const t0=Math.max(0,t-lag)
  const turn=1.121*Math.cos(t*.041+phase)+Math.sin(t0*.103)*2.861*Math.exp(-t0/49)
  const hit=twinkle(t,lag+6,5.413)
  const base=ease(t,lag,lag+16)
  const chain=stroke('M0 -21V'+l,ink,7.78)+stroke('M-1 -21V'+l,'@reed',3.35)
    +repeat(Math.max(0,Math.floor(l/27)),i=>pin(0,27*i,4.83,false,68))
  const droplet=path('M0 0C9 27 23 43 15 57L0 91L-15 57C-22 43 -10 27 0 0Z','@facet',ink,3.61)
    +poly([[0,5],[-15,51],[-1,41],[15,51]],'#a6fff1',sun,1.18,.747)
    +poly([[-1,41],[-15,51],[0,88]],'#204e91',ice,1,.469)
    +stroke('M0 8L-6 42 0 81 6 42Z',milk,1.122,.65)
    +round(0,49,76,'@lagoon',undefined,0,base*.67)+star(-4,43,7+8*base+hit*20,ice,.941)
  const medallion=round(0,0,19,gold,ink,2.3)+rim(16,'#3a2137',3.27)+jewel(0,0,11.1,.15+base*.837)
  return shove(x,0,chain+shove(0,l,droplet+medallion),turn,k)
}
function rib(f:Frame){
  const {t,id}=f,night=nightfall(t)
  const inner=id==='catch'||id==='six',wide=id==='flight'
  const c=wide?1.174:inner?1.362:1.655
  const x=957+(f.cx+1.538)*-24+f.azimuth*4.811
  const y=772*c+(wide?-2:inner?-22:-73)+(f.cy-6.66)*56
  const metal=path('M-2200 -1282H2200V918H780V0A780 780 0 0 0 -780 0V918H-2200Z','@overlay-rib',ink,4.6)
    +stroke(arc(789,-90,90),ink,52)+stroke(arc(788,-90,90),'@rib',45.1)
    +stroke(arc(817,-90,90),'@reed',4.7)+stroke(arc(790,-90,90),'#bc795e',2.04,.68)
    +stroke(arc(777,-90,90),purple,10.88)+stroke(arc(763,-90,90),milk,2.08,.898)
    +repeat(49,i=>rotate(i*3.75-90,i%6?pin(0,-788,4.23,true,i*43):jewel(0,-788,11.8,.261+night*.71)))
  const tracery=stroke(arc(717,-90,90),sun,1.315,.358)
    +repeat(13,i=>rotate(i*15-90,stroke('M0 -766V-720','#43264a',11.6)+stroke('M-1 -770V-719',sun,2.09,.844)
      +path('M-27 -764L0 -713L27 -764L16 -764L0 -735L-16 -764Z','@reed',ink,1.795)+pin(0,-728,6.13,true)
      +leafMark(0,-698,0,11.2,gold,.74)))
  const dial=group('engraving',stroke(arc(676,-90,90),'#ffe8bb',1.29,.579)
    +stroke(arc(672,-90,90),sun,2.235,.438)+stroke(arc(649,-90,90),milk,1.19,.531)
    +repeat(145,i=>rotate(1.25*i-90,stroke(i%6?'M0 -669V-663':'M0 -673V-651',i%6?'#ffda86':milk,i%6?.84:1.633,.68)))
    +repeat(25,i=>rotate(i*7.5-90,i%2?round(0,-642,1.316,ice):star(0,-636,7,milk,.73))))
  const stations=repeat(6,i=>{
    const angle=(i-2.5)*24
    const b=bells[5-i]!
    const warm=ease(t,b,b+6)
    const pulse=twinkle(t,b+5,6.768)
    const v=.36+.64*warm,k=11.61*(1+pulse)
    return rotate(angle,stroke('M0 -768V-704','#daac68',2.082,.777)+shove(0,-705,
      rim(19,'#efba72',1.58,.649)+round(0,0,72,'@cool-dust',undefined,0,.211+.428*pulse)
      +round(0,0,12,ink,sun,1.519)+jewel(0,0,9.861,warm)+star(0,0,k,ice,v)))
  })
  const active=repeat(6,i=>{
    const start=bells[i]!,age=t-start
    if(age<0||age>67)return ''
    const u=clamp(age/67)
    const a=60-i*24
    const d=54*(1-(1-u)**2)
    return stroke(arc(650,a-d,a+d),ice,1.643,1-u)
      +rotate(a-d,star(0,-650,9.303,milk,1-u))+rotate(a+d,star(0,-650,9.303,milk,1-u))
  })
  return shove(x,y,metal+tracery+dial+stations+active,f.azimuth*.138,c)
}
function banks(f:Frame){
  const {t,id,azimuth}=f
  const l=id==='strike'||id==='offer'?1:0
  const k=id==='breath'||id==='answer'?1.301:.968
  const wash=id==='answer'||id==='breath'?.473:.927
  const travel=bells.reduce((a,b)=>a+ease(t,b-2,b+19)*9,0)
  return repeat(2,i=>{
    const sign=i===0?1:-1
    const x=(i?2031:-111)-sign*(l?-33:1)+azimuth*1.71
    const y=(i?622:511)+(f.cy-6.5)*68
    const d=sign*(t*.054+travel)
    const gear=wheel(213,42,7,32+d,'@rib',ink,1.988)+rim(179,'@reed',4.288)
      +rotate(-d*.856,wheel(137,27,6,15,'@trim',ink,2.219))
      +round(0,0,87,purple,ink,2.15)+rim(85,'@reed',2.64)+pin(0,0,66,false,24+d)
    return shove(x,y,gear,0,k,wash)
  })
}
function sill(f:Frame){
  const {t,azimuth}=f
  const y=f.id==='flight'?984:1042
  return shove(-82+3*azimuth,y,
    rect(-150,0,2380,154,'@case',ink,4.42)+rect(-128,-11,2392,11,edge,ink,2.351)
    +stroke('M-121 18H2210',sun,2,.53)
    +repeat(32,i=>shove(i*71,41,path('M0 -15L11 0L0 15L-11 0Z',purple,'#90485d',2.16)
      +round(0,0,4.231,'#ffd876')
      +round(0,0,24,'@wake-lamp',undefined,0,.248+.582*ease(t,354-i*8,397-i*8)))))
}
export function glass(f:Frame){
  const {id,azimuth}=f,d=azimuth*1.194
  const trim=pendant(f,51+d,263,1.087,7,3)+pendant(f,152+d,125,.767,0,5)
    +pendant(f,1842+d,331,1.123,2,4)+pendant(f,1745+d,99,.728,4,2)
  return group('brass-arch',rib(f)+banks(f)+sill(f)+(id==='strike'||id==='answer'?'':trim))
}
export function wildflowers(f:Frame){
  const {t,id,azimuth}=f
  const full=id==='flight'||id==='six'||id==='catch'
  const r=full?.886:.679
  const dirs:P[]=id==='listen'?[[1938,-1]]:id==='strike'?[[13,1]]:[[1,1],[1924,-1]]
  const mass=dirs.map(([x,d],i)=>shove(x+.862*azimuth,1089,border(i?7:5,t,.938),0,d*r,1,r)).join('')
  const branch=(x:number,d:number)=>shove(x+azimuth,-29,bough(t),0,d,1,Math.abs(d))
  const leaves=(id==='answer'||id==='strike'?'':branch(-107,full?.897:.769))+(full||id==='answer'?branch(2053,-1.012):'')
  return group('window-box',mass+leaves)
}
