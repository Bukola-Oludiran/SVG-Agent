/** Ink plates and the matching set. No key pose is an image input.
 * The camera is resolved once for the exposure. */
import {type V,norm,sub,add,mix} from '../../../src/construction/space.ts'
import type {Camera} from '../../../src/construction/travel/course.ts'
import {type Player,type PlayerId,ease,pulse} from '../station/company.mts'
import {type Pass,printPlayer} from '../station/print.mts'
import {group,rect,doc,defs,round,oval,star,glint} from '../station/style.mts'
import {skyColors} from '../station/weather.mts'
import {glass} from './glaze.mts'
import {bracket} from './socket.mts'
import {crystal,crystalColors} from './crystal.mts'
import {calfColors} from './calf.mts'
import {incoming,departure} from './light.mts'
import {outside,deck,deckColors,shadow,wind} from './deck.mts'
import {stirrup} from './brass.mts'
import {type Frame,type Take} from './score.mts'
import {photograph} from './camera.mts'
import {shot} from './shots.mts'

export const levels=['Sky','Distance','Deck','Shadows','Hoist','Rear','Middle','Front','Crystal','Flight','Wind','Light'] as const
export type Level=typeof levels[number]
export type Layers=Record<Level,string>
export function blank(){return Object.fromEntries(levels.map(k=>[k,''])) as Layers}
export type Credit={who:PlayerId,density:number,triangles:number}
export type Options={balcony?:boolean,pass?:Pass,plain?:boolean,omit?:boolean,density?:number,cam?:Camera}
export function frame(layers:Layers,cam:Camera,cast:Credit[]=[],more=''){
  const colours=defs(true)+'<defs>'+skyColors()+calfColors()+crystalColors()+deckColors()+more+'</defs>'
  const image=(keep:readonly Level[]=levels)=>doc(colours+keep.map(k=>group(k,layers[k])).join(''))
  return {layers,cam,cast,image}
}
export function drawingLight(p:Player,f:Frame,study:boolean){
  const {t,lamp:l}=f
  const sunrise=ease(t,937,1230)
  const direction=mix([-.736,.794,.713],[-.8,.828,.761],sunrise)
  const source=norm(sub(l.center,p.eye))
  const inGlass=study?.111:(.128+.121*pulse(t,387,7,33))*ease(t,346,384)*(1-ease(t,1052,1095))
  return norm(add(direction,source,inGlass))
}
export function compose(f:Frame,take:Take={},opt:Options={}){
  const {t,oru,ama,lamp:l}=f
  const {cam:camera,show,pair,test}=opt.balcony&&opt.cam?{cam:opt.cam,show:true,pair:true,test:false}:photograph(f,take),cam=opt.cam??camera
  const pass=opt.pass??take.pass??'color'
  const plain=opt.plain||pass!=='color',part=shot(t)[1]
  const players=pair?(show?[ama,oru]:[ama]):[oru]
  const cast:Credit[]=[],layers=blank()
  const sky=plain||opt.balcony?null:outside(t,cam,test)
  layers.Sky=sky?.sky??rect(0,0,1920,1080,pass==='lines'?'#fffcf7':'#ffeacd')
  layers.Distance=sky?.clouds??''
  if(!plain){
    layers.Deck=deck(cam,t,test)
    if(cam.width>=7)layers.Shadows=players.map(p=>shadow(p,cam)).join('')
  }
  // The upper centre follows the skull for portraits, and the rigid
  // axle for the grip and both witness cameras. Keep all sole vertices
  // on the corrected lower projection even when the car rolls.
  const focus=show&&(!pair||test||part==='catch'||part==='signal'||part==='lift')?l.bar.center:oru.eye
  const plate=cam.plate(oru.place,oru.place.local(focus))
  const project=(q:V)=>plate.project(oru.place.local(q))
  if(show&&(!plain||pass==='flat'))layers.Hoist=bracket(t,project,opt.balcony?2.99:14)
  for(const p of players){
    if(opt.omit)continue
    const pilot=p===oru
    const seaLight=t>696&&!test
    const energy=test?.397:ease(t,379,390)*(.437+.249*pulse(t,390,7,17))*
      (1-.47*pulse(t,696,22,23))*(1-ease(t,1074,1116))
    const bounce=pilot&&energy>0?{source:p.place.local(l.center),amount:energy,
      colour:seaLight?'#80ffed':'#ffbb51',distance:seaLight?2.33:2.795}:undefined
    const actor=printPlayer(p,cam,{pass,density:opt.density,night:false,reflect:glass(t),time:t,bounce,
      sun:drawingLight(p,f,test),pivot:pilot?focus:p.eye,prop:pilot?stirrup(p,l):undefined})
    const {who,density,triangles}=actor
    cast.push({who,density,triangles})
    layers[pilot?'Front':'Rear']=actor.art
  }
  if(show){
    const lamp=crystal(l,project,cam.at,pass,test)
    const {unit,center}=lamp
    const [x,y]=center
    const hot=(test?1:ease(t,380,389))*(1-ease(t,691,714))
    if(!plain){
      // The hottest centre is inside the brass. Let a much weaker
      // reflection reach the fingers and the painted floor.
      layers.Middle=lamp.light
      layers.Light+=round(x,y,unit*1.754,'@flare',undefined,0,hot*.224)+
        round(x,y,unit*2.04,'@cold',undefined,0,.212*(1-hot))+
        oval(x+unit*.047,y-unit*.032,unit*1.22,.079*unit,'@blaze',.366*hot)
      if(!test)layers.Flight=incoming(f,cam,project,center,unit)+departure(f,cam,project,unit)
      const hotFloor=cam.screen([l.center[0],0,l.center[2]])
      if(cam.width>10)layers.Shadows+=oval(...hotFloor,unit*2.047,unit*.417,hot>.1?'@flare':'@cold',.668*hot+.226)
      const flash=pulse(t,530,3,11)
      const k=project(l.atBail([.489,-.001,.083]))
      if(flash>0)layers.Light+=round(...k,.47*unit,'@blaze',undefined,0,.6*flash)+star(...k,.231*unit,glint,flash)
    }
    layers.Crystal=lamp.art
  }
  if(!plain){
    if(!test)layers.Wind=wind(t,cam)
    layers.Light+=rect(0,0,1920,1080,'@corner')
  }
  return frame(layers,cam,cast)
}
