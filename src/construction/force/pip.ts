/** Pip answers the gesture. The contact is addressed in the offering
 * hand, and both feathers and wrist are rebuilt for every phase. */
import type {Study} from './view'
import {handFrame} from '../volume-read'
import {wingStroke} from './animals'
import {type P,type V,group,shift,plus,diff,unit,perp,between,place} from './pen'
import {clamp} from '../space'

export function perch(v:Study){
  const hand=handFrame(v.s,v.pose,v.far)
  return hand.point([0,.434,.082])
}
export function bird(v:Study){
  if(!v.view.pip||(!v.bench&&!v.seat)||v.q.freeHand==='drop')return ''
  const {pen,c,pt,zoom:z,q}=v
  const {contour,draw,brush,dot}=pen
  const {mask,flat,ink,detail}=c
  const paint=(x:string)=>mask?ink:flat?x:c.blank
  const gold=paint('#edaa39'),copper=paint('#bf663a'),sea=paint('#167583'),blue=paint('#225172'),teal=paint('#38b9b3'),peach=paint('#ffe3a0')
  const stage=v.view.pip===true?{}:v.view.pip
  const flight=clamp(stage.lift??(q.beat==='push'?clamp(((q.travel??1)-.392)/.608):0))
  const flap=clamp(stage.open??(q.beat==='push'?clamp((q.travel??1)*2):0))
  const phase=stage.phase??.204
  const ground=stage.at?v.screen(stage.at):pt(perch(v))
  const center=stage.at?ground:shift(ground,(9*flight+11*Math.sin(flight*Math.PI))*z/100,-flight*1.13*z)
  // Preserve the size of the bird across its entire path.
  const scale=Math.min(1,z*.01034)
  const P=(path:P[],color:string,w=1.73)=>contour(path,color,ink,w,.763)
  const strand=(a:P,b:P,width:number,tint:string,weight=1.136)=>{
    const n=perp(unit(diff(b,a)))
    const top=plus(between(a,b,.491),n,-width)
    const edge=[plus(a,n,-width*.311),top,between(top,b,.568),b,plus(between(a,b,.578),n,width*.543),plus(a,n,width*.419)]
    return P(edge,tint,weight)
  }
  const bow=clamp(stage.nod??(.71*v.load))
  let rear='',front='',tail='',body='',foot='',face=''
  // A resting fan lies along the flank. Blend its fold angles toward
  // the two-bone wing rig as Pip opens his wings.
  const wing=(near:boolean)=>{
    const side=near?1:-1
    const {shoulder,elbow,wrist,fingers}=wingStroke(phase,side)
    const project=([x,y,z]:V):P=>[14+(x*.76+z*.65)*41,-36-y*43+z*4]
    const blend=(p:V,to:P)=>between(to,project(p),flap)
    const a=blend(shoulder,[1,-46])
    const b=blend(elbow,[13,-25])
    const w=blend(wrist,[32,-29])
    let g=''
    for(let i=5;i>=0;i--){
      const f=fingers[i]!
      const start=blend(f.base,[28-i*1.51,-29+.722*i])
      const end=blend(f.end,[63-4*i,-31+i*4.42])
      g+=strand(start,end,(3.2+.31*i)*(1+.251*flap),[sea,blue,blue,sea,blue,blue][i]!)
      if(detail&&i%2===0)g+=brush([between(start,end,.54),between(start,end,.72),end],.922,flat?teal:ink)
    }
    const mid=between(b,w)
    g+=strand(a,w,12,sea,1.805)
    g+=P([shift(a,-6,-1),shift(w,1,-5),shift(w,3,1),mid,b,shift(a,-6,9)],teal,1.622)
    if(detail){
      g+=brush([shift(a,4,5),between(a,w,.66),w],1.492,flat?peach:ink)
      g+=dot(a,6.747,gold,6.747,0,1.393,ink)+dot(a,3.549,blue,3.549,0,1.06,ink)
    }
    if(v.pass==='flow'){
      g+=pen.arrow([a,b,w],near?'#D44A2C':'#4b8292',2.2)
      g+=dot(w,3.7,'white',3.7,0,1.49,'#D44A2C')
    }
    return g
  }
  for(const d of [-1,1]){
    const t=d*7.5
    const toe:P=[t,-1.861*flight-3.292*d]
    const heel:P=[t+2.944,-10.791+flight*3]
    const shin:P=[t-1.525,-17.61]
    foot+=draw([shin,heel,toe],3.798,ink)+draw([shin,heel,toe],1.639,gold)
    foot+=dot(heel,2.971,copper,2.971,0,1.269,ink)
    for(const r of [-1,1])foot+=brush([shift(toe,4,-3),shift(toe,-2,-1),shift(toe,-7,r*2),shift(toe,-9,1+r*2)],1.472,ink)
  }
  for(const d of [1,0,-1])tail+=strand([23,-24],[73+d*7,-14-d*9-flight*15],6.643,d===1?teal:blue,1.405)
  rear=wing(false)
  body=P([[-18,-53],[1,-51],[25,-39],[42,-25],[28,-16],[9,-11],[-11,-14],[-23,-26],[-24,-42]],sea,2.033)
  body+=P([[-21,-43],[5,-34],[22,-19],[8,-11],[-9,-13],[-20,-23],[-24,-34]],gold,1.281)
  const key:P=[-9,-26]
  if(detail){
    body+=dot(key,10.5,copper,11,-8,1.214,ink)+dot(key,8,blue,8.684,0,1.126,ink)
    body+=draw([shift(key,-4,-4),key,shift(key,3,-1.7)],1.688,flat?peach:ink)
    body+=dot(key,1.381,gold)
  }
  front=wing(true)
  // The beak leads the response. The crest trails the skull.
  for(const d of [1,0,-1])face+=strand([9,-6],[37+d*6,-38+d*7],4.692,d?sea:gold,1.28)
  face+=P([[-21,-1],[-16,-16],[-2,-22],[15,-18],[24,-8],[23,5],[11,17],[-6,19],[-19,11]],teal,1.921)
  face+=P([[-25,-3],[-47,-5],[-55,1],[-28,8],[-10,5],[-9,-2]],gold,1.647)
  face+=P([[-21,6],[-16,13],[-3,19],[11,16],[20,6],[7,8],[-3,4]],peach,1.405)
  if(detail){
    face+=brush([[-53,1],[-36,1],[-25,4],[-18,4]],1.344,ink)
    face+=brush([[0,1],[8,2],[23,-3]],4.38,blue)
    face+=brush([[0,5],[8,5],[21,1]],2.393,flat?copper:ink)
    const eye:P=[-10,-3]
    face+=dot(eye,11.761,gold,11.761,0,1.635,ink)
    face+=dot(eye,8.774,ink)+dot(shift(eye,-3,-3),3.173,c.blank)+dot(shift(eye,3,3),1.14,c.blank)
  }
  const tilt=-7+bow*20-13*flight
  const pose=tail+rear+foot+body+place(face,[-14+2*bow,-54+.728*bow],tilt)+front
  return group('pip',place(pose,center,0,scale))
}
