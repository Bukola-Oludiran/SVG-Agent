import {gate} from './architecture.mts'
/** The outer races of the celestial lock. The return stream lifts
 * spray in two flumes. Drops, foam and the curtain inside the oculus
 * all travel up, with a short heavy recoil at each lip. */
import {type P,tau,clamp,sample} from '../../../src/construction/space.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {group,shove,star,stroke,oval,round,repeat,stream,rotate,rect,ink,milk,sun,
  path,xy,loop,rim,linear,radial} from '../wind/ink.mts'
import {foam,pear,jade} from './sky.mts'
import {gold,jewel,wheel} from '../wind/metal.mts'
import {clockGate,vanes,gateDefs} from './oculus.mts'
import type {Set} from './perspective.mts'
export const fallsDefs=()=>gateDefs()
  +linear('flume',[[0,'#a3ffff',0],[.237,'#9cfcf2'],[.361,'#24dbe8'],[.452,'#2d84c9'],[.816,'#0e5595'],[1,'#122864']])
  +linear('viridian',[[0,'#1ca6bf'],[.273,'#158995'],[.54,'#13598b'],[.875,'#14366c'],[1,'#0b244f']])
  +linear('spray',[[0,'#61b7fb',0],[.244,'#4ed4f6',.74],[.613,'#abf8f3',.731],[1,'#e2ffdb',0]])
  +linear('filter',[[0,'#201b4d',.49],[.39,'#3e4888',.121],[.82,'#30bece',.07],[1,'#8bffff',.384]])
  +radial('foam-haze',[[0,'#defee3',.81],[.18,'#a0fcec',.64],[.54,'#4ee2ef',.294],[1,'#19b0f5',0]])
function texture(w:number,seed:number,fn:(u:number,v:number)=>P,count:number){
  const r=stream(53712+seed)
  return repeat(count,i=>{
    const u=r(),v=(w*(.0091+.0136*r())+r())%1
    const long=.019+.176*r(),a=fn(u,v),p=fn(u,clamp(v-long)),q=fn(u,clamp(v-long*.5))
    const alpha=Math.sin(v*Math.PI)**.679
    const c=i%8===0?pear:i%3===1?jade:foam
    const ribbon=stroke('M'+xy(p)+'Q'+xy(q)+' '+xy(a),c,.529+2.115*r(),alpha*(.238+.619*r()))
    return ribbon+(i%3?round(...a,1.073+r()*2,c,undefined,0,alpha):star(...a,4.11+r()*8.41,c,alpha))
  })
}
function streamBed(fn:(u:number,v:number)=>P,pigment:string,opacity:number,l=0,r=1){
  const a=sample(48,v=>fn(l,v)),b=sample(48,v=>fn(r,1-v))
  return path(loop([...a,...b]),pigment,undefined,0,opacity)
}
function cascade(w:number,seed:number){
  const track=(u:number,v:number):P=>{
    const x=213+u*166
    const speed=(v*6.184+u*1.65)-w*.094
    const y=662-1266*v-84*u*Math.sin(tau*v*1.567)
    return [x+(480+u*176)*(1-v)**4+202*Math.sin(v*3.719)+13*Math.sin(speed)+v**4*99*u,y]
  }
  const flow=streamBed(track,'@flume',.877)
    +streamBed(track,'@intake',.94,.03,.327)
    +streamBed(track,'@spray',.841,.327,.547)+texture(w,seed,track,167)
  const far=(u:number,v:number):P=>[222+121*u+76*Math.cos(3.08*v+u)+43*v,511-1080*v]
  const slender=streamBed(far,'@flume',.737)+texture(w,seed+4,far,67)
  const blur=oval(522,112,328,774,'@glacier',.748)
  return blur+slender+flow
}
function eddy(w:number,i:number,point:(t:number)=>P,k:number){
  const r=stream(73871+i)
  return repeat(96,j=>{
    const u=(w*(.009+.014*r())+r())%1,a=r()*tau
    const [x,y]=point(u),d=(.22+.777*u)*r(),s=k*(.32+.974*r())
    const opacity=clamp(4.2*u*(1-u))
    const cx=x+d*k*13.6*Math.sin(a),cy=y+d*k*5.96*Math.cos(a)
    const hot=j%12===1
    return hot?star(cx,cy,s*1.818,milk,opacity):
      j%2===0?round(cx,cy,s*.527,foam,undefined,0,.831*opacity)
      :oval(cx,cy,s*.663,s*1.36,'@foam-haze',opacity*.669)
  })
}
function sluice(w:number,side:number){
  const iron=rect(-136,57,272,1853,'@glass-arch',ink,5.36)
    +path('M-152 19L-125 -59H128L150 19L119 194L103 257H-103L-119 193Z','@pier-face',ink,4.315)
  const port=repeat(3,i=>shove(71*(i-1),231,
    path('M-29 490V33Q-29 0 0 -11Q26 -2 29 33V490Z','@flume',gold,3.933)
    +stroke('M-12 380V26 M1 228V43 M9 152V25 M18 187V76',foam,2.58,.793)))
  const roof=path('M-138 -44Q-73 -102 -52 -206L-24 -181L0 -338L28 -189L57 -233L65 -185Q76 -132 141 -45Z','@night-feather','@gate-gold',4.827)
    +path('M-28 -112L0 -310L29 -120L0 -92Z','@gold',ink,3.533)
    +stroke('M-83 -48Q-66 -87 -49 -143 M82 -49 Q55 -137 53 -170',gold,4.928)
    +jewel(0,-163,20,.87)
  const bars=repeat(4,i=>rect(-153,-54+76*i,306,9.14,gold,ink,1.739))
  const dial=shove(0,22,round(0,0,118,'@marine',ink,4.647)+wheel(116,37,8,w*side*.586,gold,ink,2.377)
    +rim(86,'#161740',14.2)+rim(81,foam,1.91)
    +wheel(62,18,6,-w*side*1.203,'@crown-blue',ink,2.258)+jewel(0,0,35,.778)+star(0,0,16,pear)
    +repeat(12,j=>rotate(j*30,round(0,-89,4.38,j%3?foam:sun))))
  const lamps=repeat(5,i=>shove(48*(i-2),159,round(0,0,43,'@helios',undefined,0,.97)+oval(0,0,8,17,'@lumen',1,ink,1.838)))
  return iron+port+bars+roof+dial+lamps
}
function court(w:number){
  const beams=repeat(26,i=>{
    const color=i%5===0?'@lamp-wall':'@teal-wall'
    const a=1.12*Math.cos(w*.062+i*.486)
    return rotate(i*(360/26)+a,path('M-2 -301 L4 -303 L89 -1077L-38 -1244Z',color,undefined,0,.132+.173*Math.cos(i*3.22+w*.035)**2))
  })
  const smallSpires=repeat(2,i=>group('buttress',shove(611,122,sluice(w,i?1:-1),0,1.097)+shove(877,-87,sluice(w,i?-1:1),0,.691),
    i?'scale(-1 1)':''))
  const springs=repeat(2,i=>group('plume',cascade(w,i)+(i?'':oval(334,11,197,511,'@glacier',.39)),i?'scale(-1 1)':''))
  const silver=repeat(2,i=>group('mist',eddy(w,i,u=>[553-167*u,499-717*u],10.79)+eddy(w,i+2,u=>[898-219*u,631-556*u],15.187),
    i?'scale(-1 1)':''))
  const sentinels=repeat(2,i=>group('post',shove(gate.towerOffset,gate.towerLevel,sluice(w,i?1:-1),0,gate.towerScale),i?'scale(-1 1)':''))
  const dark=rect(-2240,-1729,4480,3376,'@filter')
  return dark+beams+smallSpires+springs+sentinels+vanes(w)+silver+clockGate(w)+oval(514,523,429,192,'@glacier',.86)+oval(-514,523,429,192,'@glacier',.886)
}
export function lock(g:Set){
  const {w,id}=g.f
  if(id!=='gate'&&id!=='ascent')return ''
  const s=gate.distance,h=gate.height
  const [x,y]=g.pt(s,0,h)
  const k=g.k(s,0,h)/gate.scale
  const active=ease(w,505,562)
  if(active<.001)return ''
  const glow=oval(x,y,824*k,659*k,'@glacier',.62)
  return group('celestial-lock',glow+shove(x,y,court(w),g.f.camera.roll,k),'',active)
}
export function torrents(g:Set,front=false){
  const {id,w}=g.f
  if(!['ascent','gate','stones','above'].includes(id))return ''
  const wet=id==='above'?1-ease(w,556,592):id==='ascent'?.696+.304*ease(w,467,510):id==='gate'?.617*(1-ease(w,646,711)):ease(w,424,475)*.563
  if(wet<.002)return ''
  const r=stream(front?637217:1316)
  const both=repeat(2,i=>{
    const s=i?1:-1
    const wave=(u:number,v:number):P=>{
      const a=w*.079+u*2.9-v*3.39
      const x=(front?268:85)-(346-211*u)*(1-v)**1.762+39*Math.sin(a)+123*Math.cos(v*5.9+u)
      const y=1293-v*(1041+266*u)+52*Math.sin(.053*w+u*4.47)
      return [x,y]
    }
    const brush=streamBed(wave,'@viridian',front?.963:.757)+streamBed(wave,'@spray',.836,0,.18)
      +texture(w,105+i+(front?7:0),wave,96)
    const brushX=front?-186:128
    const arc=shove(brushX,100+Math.sin(w*.045+i)*172,brush,6.43)
    const vapour=repeat(37,j=>{
      const u=(w*(.005+.01*r())+r())%1,y=1196-u*1220
      const d=21+214*r(),x=(front?10:181)+r()*202-u*156
      const hot=j%8===1
      return hot?star(x,y,d*.137,milk,.74):oval(x,y,d,d*.712,'@foam-haze',.689*Math.sin(u*3.14159))
    })
    const spray=eddy(w,i+(front?13:37),u=>[95+213*u,1270-1263*u],14.6)
    const color=front?arc+spray+vapour:vapour+arc+spray+oval(174,796,268,641,'@glacier',.7)
    return group('uprush',color,s===1?'translate(1920 0) scale(-1 1)':'')
  })
  const surge=ease(w,476,508)-ease(w,524,557)
  const vapor=front?oval(1014,1062,1312,261,'@foam-haze',.381*surge):oval(932,441,1231,754,'@glacier',.995*surge)
    +oval(820,369,1086,672,'@foam-haze',.984*surge)+oval(1089,956,912,735,'@glacier',.848*surge)
  const fog=vapor+(front?'':oval(915,1029,1176,635,'@glacier',.732))
  return group('river-walls',both+fog,'',wet*(front?.761:1))
}
