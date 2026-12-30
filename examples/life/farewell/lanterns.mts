/** A ripple starts at the observatory. The bridges and streets follow it out. */
import {type P} from '../../../src/construction/space.ts'
import {eye} from '../../../src/construction/keeper/leviathan.ts'
import {at,ease,pulse} from '../station/company.mts'
import {group,glint,shove,oval,snow,round,stroke,pt,star,repeat} from '../station/style.mts'
import {animal} from '../keeper/hull.mts'
import {whole} from '../keeper/enamel.mts'
import {town} from '../keeper/roost.mts'
import {fixture,spindrift} from '../lantern/sky.mts'
import {pup} from '../lantern/calf.mts'
import {ring} from '../lantern/light.mts'
import type {Layers} from '../lantern/stage.mts'
import {scintilla} from './horizon.mts'

function bow(n:number){
  const k=at(n)
  return {
    x:k([-11,516],[41,612],[108,713],[153,826]),
    y:k([-9,613],[28,573],[62,566],[114,504],[146,476]),
    scale:k([-6,.951],[38,.921],[98,.855],[143,.78]),
    pitch:k([-4,-4],[19,.3],[47,6],[63,5],[95,-8],[142,-9])
  }
}

export function radiance(n:number,x:number,delay:number){
  const when=11+Math.abs(x)*.14+(delay-19)*.347
  return ease(n,when,when+9)
}

function spill(n:number,point:P,scale:number){
  const [x,y]=point
  const awake=ease(n,1,17),beat=pulse(n,19,11,22)
  const force=awake*(.721+.137*Math.sin(n*.15))+.4*beat
  const plume=repeat(13,i=>{
    const a=i*2.3999+.05*n,r=(138+i*14)*beat
    const end=pt(r*Math.cos(a),r*Math.sin(a))
    return stroke('M0 0 L'+end,snow,1.37,.43*beat)
  })
  const lit=oval(0,0,311,87,'@flare',force)+round(0,0,276,'@blaze',undefined,0,force)
    +plume+oval(0,0,336,.873+beat*1.716,glint,.618*awake)+scintilla(n,[0,0],32*awake+42*beat)
    +ring(0,0,n-18,215,32,snow)+ring(0,0,n-21,346,31)
  return group('city-bell',shove(x,y,lit,0,scale))
}

type Place=ReturnType<typeof bow>
export function fleet(layers:Layers,n:number,place:Place=bow(n)){
  const {x,y,scale,pitch}=place
  const glance={x:at(n)([0,7],[29,1],[61,4],[92,8]),y:4+6*pulse(n,48,31,21),
    size:.871-.849*pulse(n,48,6,10)-.83*pulse(n,279,6,8)}
  const w=animal(1653+n,1,10+6.644*Math.sin(n*.034),glance,{pitch,roll:2.478+3.939*Math.sin(n*.044)})
  const body=(art:string)=>shove(x,y,art,0,scale)
  const point=fixture(w,x,y,scale),watch=fixture(w,x,y,scale,eye)
  const beacon=ease(n,6,22)
  layers.Deck=body(town(w,beacon,(x,d)=>radiance(n,x,d)))
  layers.Shadows=body(whole(w).replaceAll('url(#copper)','url(#bellyCopper)'))
  layers.Hoist=spill(n,point,scale)+round(...watch,83*scale,'@blaze',undefined,0,.563*pulse(n,62,9,26))
  layers.Distance+=round(...point,653*scale,'@blaze',undefined,0,.411*beacon)
}

export function nod(n:number){
  const k=at(n)
  return {x:k([-8,1438],[29,1509],[59,1594],[127,1691]),
    y:k([-8,305],[19,296],[49,491],[64,534],[111,394],[136,288]),
    scale:k([0,.813],[35,.883],[73,.772],[120,.569]),
    yaw:k([0,13],[48,32],[83,6],[121,-7]),
    dive:k([-11,9],[13,-7],[41,32],[59,13],[78,-14],[121,-23])}
}

export function calf(layers:Layers,n:number,place=nod(n)){
  const {x,y,scale,dive,yaw}=place
  const t=n+1727
  const bank=5.362*Math.cos(n*.061)-14.37*pulse(n,37,22,25)
  const look=at(n)([0,-3],[28,-10],[55,-6],[113,8])
  const lids=pulse(n,42,7,10)+pulse(n,297,5,7)
  const image=pup(t,{kind:'calf-bow',dive,yaw,bank,look,lids})
  const light=round(x,y,327*scale,'@cold',undefined,0,.824)
  layers.Middle=spindrift(t,x,y,scale,dive,.823)+light
  layers.Front=group('calf-bow',shove(x,y,image,0,scale))
}

export function wake(t:number,d:number){
  return repeat(117,i=>{
    const f=((i*.6823+t*.00188)%1),x=(i*387.327+t*.487+d+5284)%2201-109
    const y=921-f*776+41*Math.cos(i*.175+t*.065)
    const opacity=Math.sin(f*3.141593)*(.46+.416*Math.cos(i+t*.113))
    const r=i%9?1.57:6.314
    return star(x,y,r,snow,opacity)+round(x,y,r*5,'@blaze',undefined,0,opacity*.821)
  })
}
