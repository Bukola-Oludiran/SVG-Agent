import {type P,type V} from '../../../src/construction/space.ts'
import {type Player,ease} from '../station/company.mts'
import {printPlayer} from '../station/print.mts'
import {group,glint,oval,round,rect,shove,ice,snow,star,stroke,arc} from '../station/style.mts'
import {frame,blank,type Layers} from '../lantern/stage.mts'
import {deck,shadow} from '../lantern/deck.mts'
import {stirrup} from '../lantern/brass.mts'
import {glass,type Reflection} from '../lantern/glaze.mts'
import {crystal} from '../lantern/crystal.mts'
import {ring} from '../lantern/light.mts'
import {passengers,type Passengers} from './deck.mts'
import {flashes,power} from './load.mts'
import {fillSky,pigments,dust} from './blue-hour.mts'
import type {Finish} from './score.mts'

export const preview=(t:number,pass:Finish='color')=>promenade(passengers(t),pass)

export function promenade(f:Passengers,pass:Finish){
  const layers=background(f,pass)
  const solo=f.t>=343&&f.t<445
  const oru=draw(f,f.oru,pass)
  const ama=solo?undefined:draw(f,f.ama,pass)
  layers.Rear=ama?.art??''
  layers.Front=oru.art
  lamp(f,layers,pass)
  const credits=ama?[ama.credit,oru.credit]:[oru.credit]
  return frame(layers,f.camera,credits,pigments())
}

function background(f:Passengers,pass:Finish){
  const layers=blank()
  if(pass!=='color'){
    layers.Sky=rect(0,0,1920,1080,'#fffaf1')
    return layers
  }
  const {camera,t,oru,ama}=f
  const slide=(t<280?156*ease(t,154,219):t>1400?290*ease(t,1500,1621):0)+camera.azimuth*13
  fillSky(layers,t,slide)
  layers.Distance+=round(1661,838,934,'@blaze',undefined,0,.351)
  layers.Deck=deck(camera,t+1800)
  if(camera.width>7)layers.Shadows=shadow(oru,camera)+shadow(ama,camera)
  layers.Wind=dust(t,slide)
  layers.Light=rect(0,0,1920,1080,'@corner')
  return layers
}

export function draw(f:Passengers,p:Player,pass:Finish){
  const {lamp,t,camera}=f
  const carries=p===f.oru
  const pivot=carries?lamp.bar.center:p.eye
  const prop=carries?stirrup(p,lamp):undefined
  const light={amount:.633*power(t),source:p.place.local(lamp.center),distance:5.65,colour:'#ffbd6c'}
  const motion=light.amount?{light}:{}
  const sun:V=[-.578,.862,.794]
  const reflect=glass(t+1800,signalInGlass(t))
  const options={pass,pivot,prop,reflect,sun,motion,weight:1.147}
  const {art,who,density,triangles}=printPlayer(p,camera,options)
  return {art,credit:{who,density,triangles}}
}

function signalInGlass(t:number):Reflection{
  return ({mirror,shift})=>{
    const u=ease(t,907,960)
    const strength=t<900||t>=1400?.17:.27+.345*u
    const face=round(0,0,12,'@blaze')+stroke(arc(6,-70,170),glint,.428)+star(0,0,3.74,snow)
    return shove(shift+3.47-4.71*u,-4.31,face,0,mirror?.665:1.11,strength)
  }
}

export function lamp(f:Passengers,layers:Layers,pass:Finish){
  const {camera,lamp,oru,t}=f
  const plate=camera.plate(oru.place,oru.place.local(lamp.bar.center))
  const project=(v:V)=>plate.project(oru.place.local(v))
  const pane=crystal({...lamp,t:t+1800},project,camera.at,pass)
  layers.Crystal+=pane.art
  layers.Middle+=pane.light
  if(pass==='color')layers.Flight=beam(t,pane.center,pane.unit)
  return pane
}

export function beam(t:number,point:P,scale:number){
  const fire=power(t)
  if(!fire)return ''
  const [x,y]=point
  const r=scale*(.591+.022*Math.sin(t*.27))
  const core=star(x,y,r*.731,snow)+round(x,y,r*1.47,'@blaze')+round(x,y,r*3.19,'@flare')
  const flare=oval(x,y,4.8*r,r*.762,'@blaze',.513)+oval(x,y,3.161*r,.014*r,snow,.871)
  const thin=stroke(arc(r*.697,-143,116),ice,scale*.0075)
  const trails=flashes.map(n=>ring(x,y,t-n+6,scale*1.847,27,snow)).join('')
  const light=core+shove(x,y,thin,t*2.59)+flare+star(x,y,r*.704,snow)
  return group('send',light+trails,'',fire)
}
