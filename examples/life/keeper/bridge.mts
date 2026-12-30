import {gate} from '../passage/architecture.mts'
/** Continue the last exposure of the rising river into the throat
 * of the water clock. Keep the same course, wing and boot phases. */
import {tau} from '../../../src/construction/space.ts'
import {road} from '../passage/route.mts'
import {flight,runBird,wingRate,power} from '../passage/flight.mts'
import {type Race} from '../passage/score.mts'
import {clockGate} from '../passage/oculus.mts'
import {district} from '../passage/canal.mts'
import {torrents,lock} from '../passage/falls.mts'
import {arcade,piers} from '../passage/arcade.mts'
import {roadbed} from '../passage/paving.mts'
import {painters} from '../passage/perspective.mts'
import {flyingBird} from '../passage/bird.mts'
import {wake,finishing} from '../passage/light.mts'
import {stepLight,shadows} from '../passage/shadows.mts'
import {figure,layers as before} from '../passage/scene.mts'
import {type Frame,inBridge} from './timeline.mts'
import {type Options,type Pair} from './acting.mts'
import {start,stage} from './crossing.mts'
import {group,shove,round,oval,rect,star,repeat,polar,xy,rim,stroke,stream,beat,ease,soft,pearl,lightBlue,azure} from './paper.mts'
const entry=runBird(718)
export function across(w:number){
  if(w<=718)return runBird(w)
  const t=w-start,k=beat(t)
  const s=entry.s+.396*(t-2)
  const x=k([2,0],[14,-.072],[28,1.413],[45,.347],[58,-1.774],[70,-.277])
  const drive=k([2,power(718)],[12,.646],[27,1],[44,.257],[51,.8],[70,.693])
  const h=k([2,entry.h],[8,entry.h-.296],[17,entry.h+.27],[29,entry.h+2.26],[43,entry.h+3.61],
      [54,entry.h+2.614],[61,entry.h+4.556],[72,entry.h+9.761])+.072*drive*Math.sin(wingRate(w)*tau)
  const point=road(s,x,h)
  const q=flight(w,[0,0,0],undefined,0,{drive,heading:k([2,93],[24,72],[51,112],[70,83]),
    bank:k([2,8],[21,13],[37,-23],[57,-6],[68,25])})
  return {s,x,h,lead:entry.lead,point,q,eye:point.world(q.eye)}
}
export function castOnBridge(f:Frame,pair:Pair):Race{
  const frame=inBridge(f),{camera,w}=frame
  const guide=f.t<=70?across(w):{...entry,point:stage},plate=camera.plate(guide.point,[0,0,0])
  return {frame,t:frame.t,w,o:pair.o,a:pair.a,bird:{...guide,plate}}
}
function veil(t:number){
  const a=soft(t,35,68,71,88)
  if(a<=0)return ''
  const r=stream(611172)
  const rays=repeat(144,i=>{
    const phase=r(),p=((t*.031+phase)%1),k=.782*p*p+.08
    const d=r()*360
    const u=polar(k*1313,d),v=polar(1313*(k-.027-.084*k),d)
    const size=1+r()**2*17
    return stroke('M'+xy(v)+'L'+xy(u),i%4?lightBlue:pearl,.62+size*.171,.68*p)
      +star(...u,size,i%2?pearl:azure,.947*Math.sin(p*3.14))
  })

  const iris=repeat(7,i=>{
    const k=((t*.024+i/7)%1)
    const rad=1403*k*k
    return rim(rad,i%2?pearl:azure,1.48+.121*rad*ease(t,44,69),.324*k)
      +rim(rad+13,lightBlue,2.65,.789*k)+shove(...polar(rad,64*i-4.642*t),star(0,0,37,pearl,k))
  })
  return group('above-water',shove(941,487,iris+rays,0,1,a)
    +oval(948,509,831,683,'@moonpool',a*.68)+oval(994,449,1900,1697,'@shine',a*.43)
    +rect(0,0,1920,1080,lightBlue,undefined,0,0,.979*soft(t,60,71,71.1,79)))
}
export function arch(t:number){
  return veil(t)
}
export function reverse(f:Frame,s:Race){
  const {t}=f
  if(t>=111)return ''

  // Viewed from the far bank. The reflected floor swells over the rim.
  const g=painters(s.frame),[x,y]=g.pt(gate.distance,0,gate.height)
  const fade=1-ease(t,82,111),k=g.k(gate.distance,0,gate.height)/gate.scale

  const core=oval(x,y,719*k,681*k,'@glacier',.673)+shove(x,y,clockGate(f.w)+round(0,0,322,'@glacier',undefined,0,.7)
       +repeat(4,i=>rim(289+i*10,lightBlue,i%2?1.183:4.33,.89)),f.roll,k)
  return group('back-of-gate',core,'',fade)
}
export function enter(f:Frame,s:Race,opt:Options){
  if(f.t===1&&!opt.plain){
    const prev=before(750,{quality:opt.quality,pass:opt.pass,density:opt.density})
    return {art:prev.art,triangles:prev.triangles}
  }
  const {t}=f,g=painters(s.frame)
  const o=figure(s,s.o,{density:opt.density}),a=figure(s,s.a,{density:opt.density})
  return {triangles:o.triangles+a.triangles,art:{
    City:opt.plain?rect(0,0,1920,1080,'#fff1eb'):district(s.frame)+lock(g)+torrents(g),
    River:opt.plain?'':piers(g)+arcade(g)+roadbed(g),
    Shadows:opt.plain?'':shadows(s,g)+wake(s,g,across),
    Oru:group('oru',o.art,s.o.plate.transform),
    Ama:group('ama',a.art,s.a.plate.transform),
    Kingfisher:group('bird',flyingBird(s,opt.pass),s.bird.plate.transform),
    Light:opt.plain?'':stepLight({...s,w:t},g)+torrents(g,true)+finishing(s)+veil(t)
  }}
}
