import {type V,type Player,ease} from '../station/company.mts'
import {printPlayer,type Pass} from '../station/print.mts'
import {blank,frame,type Layers} from '../lantern/stage.mts'
import {outside,deck,shadow} from '../lantern/deck.mts'
import {crystal} from '../lantern/crystal.mts'
import {stirrup} from '../lantern/brass.mts'
import {optics} from './optics.mts'
import {reflected,signal} from './beams.mts'
import {rect,group,oval,star,round,stream,repeat,snow,glint} from '../station/style.mts'
import {part,type Performance} from './stage.mts'

export function onDeck(pose:Performance,pass:Pass='color'){
  const layers=background(pose,pass)
  const shot=part(pose.t)
  const solo=['offer','glint','signal'].includes(shot)
  const rear=solo?undefined:draw(pose,pose.ama,pass)
  if(rear)layers.Rear=rear.art
  if(rear&&['wave','reply','reflection'].includes(shot))return frame(layers,pose.camera,[rear.credit])
  const front=draw(pose,pose.oru,pass)
  layers.Front=front.art
  lantern(layers,pose,pass)
  return frame(layers,pose.camera,rear?[rear.credit,front.credit]:[front.credit])
}

function background({camera,t,oru,ama}:Performance,pass:Pass){
  const layers=blank()
  if(pass!=='color'){
    layers.Sky=rect(0,0,1920,1080,'#fffbf5')
    return layers
  }
  const sky=outside(t+1102,camera)
  const dusk=ease(t,824,1060)-.43*ease(t,1436,1550)
  layers.Sky=sky.sky+(dusk?blue(t,dusk):'')
  layers.Distance=dusk?group('low clouds',sky.clouds,'',1-.57*dusk):sky.clouds
  layers.Deck=deck(camera,t+1102)
  if(camera.width>7)layers.Shadows=shadow(oru,camera)+shadow(ama,camera)
  return layers
}

function blue(t:number,opacity:number){
  const rng=stream(6227)
  const sky=rect(0,0,1920,1080,'@morningStar')+oval(1637,829,1298,774,'@cold',.353)
  const lights=repeat(328,i=>{
    const x=(2270*rng()+t*.631)%2270-172,y=rng()**1.447*812
    const k=.321+rng()**3*1.542,alpha=.366+.56*Math.sin(i+t*.037)**2
    const tone=i%4?snow:glint
    if(i%19)return round(x,y,k,tone,undefined,0,alpha)
    return star(x,y,k*5.764,tone,alpha)+round(x,y,k*37,'@cold',undefined,0,alpha*.64)
  })
  const light=oval(1780,420,961,774,'@blaze',.469*ease(t,1430,1490))
  return group('blue-hour',sky+lights+light,'',opacity*.913)
}

function draw(pose:Performance,player:Player,pass:Pass){
  const {camera,t,lamp,sun}=pose
  const carries=player===pose.oru
  const pivot=carries?lamp.bar.center:player.eye
  const prop=carries?stirrup(player,lamp):undefined
  const bounce=pass==='color'?reflected(pose,player):undefined
  const options={pass,sun,pivot,prop,time:t,reflect:optics(t),bounce}
  const {art,who,density,triangles}=printPlayer(player,camera,options)
  return {art,credit:{who,density,triangles}}
}

function lantern(layers:Layers,pose:Performance,pass:Pass){
  const {camera,lamp,oru}=pose
  const plate=camera.plate(oru.place,oru.place.local(lamp.bar.center))
  const project=(v:V)=>plate.project(oru.place.local(v))
  const pane=crystal(lamp,project,camera.at,pass)
  layers.Crystal=pane.art
  layers.Middle=pane.light
  if(pass==='color')layers.Flight=signal(pose,pane)
}
