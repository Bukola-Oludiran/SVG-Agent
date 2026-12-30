import {tracking} from '../../../src/construction/travel/course.ts'
import {printPlayer,type Pass} from '../station/print.mts'
import {ice,mask,stroke,round,rect,star,group,shove,oval} from '../station/style.mts'
import {pulse,ease} from '../station/company.mts'
import {frame,blank} from '../lantern/stage.mts'
import {glass} from '../lantern/glaze.mts'
import {dust} from '../umbra/blue-hour.mts'
import {exposure} from './score.mts'
import {listen,type Reply} from './ama.mts'
import {marks,port} from './answer.mts'
import {ask} from './taps.mts'
import {housing} from './porthole.mts'
import {mechanicalLock} from './lock.mts'
import {windowPlan} from './shot-depth.mts'
import {lens,answer,waves,bank,cataract,opal} from './opal.mts'

export function camera(t:number){
  const u=ease(t,634,776),v=ease(t,774,858)
  if(t<=780)return tracking([.407+.068*u,6.357-.081*u,.556],-22-4*u,2.7-5*u,16,5.395-.676*u,-2.33+2*u)
  return tracking([.212,5.902,1.65],-22-5*v,7-8*v,15,2.783-.261*v,4.76-7*v)
}

function detailed(f:Reply,pass:Pass){
  const {t,action:a,ama,key}=f
  const cam=camera(t)
  const near=Math.max(pulse(a,marks.tap,3,10),pulse(a,marks.second,3,11))
  const light={source:ama.place.local(port.center),distance:3.68,colour:'#ffca78',amount:.342+.43*near}
  const reflect=glass(t+873,({shift})=>shove(shift,-6.4,round(0,0,9,'@cold')+star(0,0,4,ice),0,1,.468))
  const opt={pass,pivot:port.center,sun:[-.724,.812,.724] as [number,number,number],
    weight:t<=780?1.152:.966,holder:'ama' as const,key,shaft:'oru' as const,density:t<=780?812:864}
  const print=printPlayer(ama,cam,{...opt,reflect,motion:{light}})
  const point=(v:typeof port.center)=>print.plate.project(ama.place.local(v))
  return {print,point,cam}
}

export function portrait(t:number,pass:Pass='color',answerDelay=0){
  return renderPortrait(listen(exposure(t,{answerDelay})),pass)
}

export function renderPortrait(f:Reply,pass:Pass){
  const {t}=f
  const {print,point,cam}=detailed(f,pass)
  const {who,density,triangles}=print,spot=point(port.center),tip=point(f.tip)
  const plane=lens(point),layers=blank(),a=f.action
  layers.Sky=bank(t)
  layers.Distance=cataract(t,(t-668)*2.31)
  const [body]=windowPlan(t,camera)
  const {art:lock,checked}=body?.mode==='solid'?mechanicalLock(point,t,behind(t)):
    {art:plane(housing(t)+behind(t)),checked:[]}
  layers.Deck=lock+shove(...spot,oval(0,0,336,878,'@cold',.56))
  layers.Front=print.art
  if(t>780)layers.Crystal=plane(waves(a-marks.tap)+waves(a-marks.second))+answer(a,spot)
  layers.Wind=dust(t,t*8.39)
  layers.Light=rect(0,0,1920,1080,'@corner')+group('sidelight',round(1912,47,529,'@blaze'),'',.329)
  const drawing=frame(layers,cam,[{who,density,triangles}],opal())
  return {drawing,spot,tip,checked}
}

export const preview=(t:number,p:Pass,d=0)=>portrait(t,p,d).drawing

function behind(t:number){
  const patient=ask(642+Math.sin(t*.067)*1.54)
  const veil=mask('window12','M-372 0A372 372 0 1 0 372 0A372 372 0 1 0 -372 0',
    group('waiting',patient.paint(true),'',.667)+stroke('M-450 -345L450 -82M-450 -271L450 -8',ice,30,.15))
  return veil
}
