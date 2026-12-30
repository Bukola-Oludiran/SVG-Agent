/** Track the compass on the actual back of the glove and the hinge under the handle. */
import {type P,type V} from '../../../src/construction/space.ts'
import {emboss} from '../../../src/construction/handoff/details.ts'
import {group,shove,rotate,glint,ice,round,snow,star,stroke,oval,pt,repeat,polar} from '../station/style.mts'
import {ring,sparkTrail} from '../lantern/light.mts'
import {at,ease,pulse,type Player} from '../station/company.mts'
import type {Performance} from './stage.mts'

import chapter from './chapter.json' with {type:'json'}
export const sparks=chapter.signals as [number,number]
type Pin={center:P,unit:number,angle:number}
const sunbeam=(t:number)=>pulse(t,811,19,19)+.832*pulse(t,850,24,21)
const power=(t:number)=>pulse(t,sparks[0],20,28)+pulse(t,sparks[1],20,27)

function compass({oru,t}:Performance){
  const slide=at(t)([795,5.121],[812,3.548],[830,2.24],[848,3.548],[869,5.221])
  return emboss(oru.actor.right.seat.hand.palm.rows,slide,.754,.013)
}

export function reflected(pose:Performance,p:Player){
  const {t,oru,lamp}=pose
  const small=sunbeam(t),flash=power(t)
  if(small&&p===oru)return {amount:small*.881,colour:'#ffcb52',distance:.934,source:compass(pose)}
  if(flash)return {amount:flash*.92,colour:'#ffbb45',distance:4.7,source:p.place.local(lamp.center)}
  const near=pulse(t,1408,21,34),far=ease(t,1427,1448)
  if(!near&&!far)return
  const source:V=[1.36,8.456,3.784]
  return {source:p.place.local(source),distance:8.197,colour:far>.11?'#ffbf49':'#5ef9e7',amount:near*.277+far*.391}
}

function cutGlass(pose:Performance,pin:Pin){
  const {oru,lamp,camera,t}=pose
  const plate=camera.plate(oru.place,oru.place.local(lamp.bar.center))
  const point=plate.project(compass(pose)),[x,y]=point,u=pin.unit
  const [a,b]=pin.center,q=sunbeam(t)
  const source:P=[a-.537*u,b-.175*u]
  const seed=stroke('M'+pt(...source)+' L'+pt(...point),glint,1.941,.53)
  const mark=round(x,y,u*.442,'@flare')+round(x,y,u*.21,'@blaze')+
    rotateAt(point,q,u)+oval(x,y,u*.34,u*.002,snow,.846)
  const pane=round(...source,u*.414,'@blaze')+star(...source,u*.076,snow)
  return group('compass-glint',seed+mark+pane,'',q)
}

function rotateAt([x,y]:P,k:number,u:number){
  return shove(x,y,rotate(12-14*k,star(0,0,u*.127,glint))+star(0,0,u*.084,snow),0,.414+.764*k)
}

function swell([x,y]:P,r:number,n:number){
  const rays=repeat(28,i=>{
    const f=.41+.59*Math.sin(i*19.648+1.83)**2
    const p=polar(r*(.55+1.4*f),360*i/28+n*1.72)
    return stroke('M0 0L'+pt(...p),i%2?glint:snow,1.5+f*.411,.211)
  })
  return shove(x,y,round(0,0,2.46*r,'@flare')+round(0,0,1.21*r,'@blaze')+rays+
    oval(0,0,r*3.62,r*.018,snow,.792)+rotate(n*.92,star(0,0,r*.641,glint))+star(0,0,r*.43,snow))
}

function tip(pin:Pin,n:number){
  const u=pin.unit,[x,y]=pin.center
  const path=(s:number):P=>{
    const q=Math.max(0,s-97)
    return [x+q*q*1.244,y-.036*u-19.164*q-1.417*q*q]
  }
  const rise=ease(n,-16,1)
  const current=rise*(1-ease(n,4,23))
  const fire=n>2?sparkTrail(n+95,path,.161*u,1-ease(n,15,26),10):''
  const centre=swell(pin.center,u*(.099+.609*rise),n)
  return group('light in glass',centre,'',current)+ring(x,y,n+3,u*1.394,28,ice)+
    ring(x,y,n,u*2.213,29,snow)+fire
}

export function signal(pose:Performance,pin:Pin){
  if(sunbeam(pose.t))return cutGlass(pose,pin)
  for(const [i,beat] of sparks.entries()){
    const n=pose.t-beat
    if(n>=-16&&n<29)return group(i?'signal-two':'signal-one',tip(pin,n))
  }
  return ''
}
