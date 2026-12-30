/** Draw in film space. An editor can request any subset in any order. */
import {digest} from '../../../src/film/storage/model.ts'
import {actor} from '../station/drawing.mts'
import {press} from '../lantern/press.mts'
import {panorama,reply,together} from './outlook.mts'
import {chase,crossing} from './call.mts'
import {outside,outsidePart,landfall} from './departure.mts'
import {type Take,exposure} from './score.mts'
import {perform,part,type Performance} from './stage.mts'
import {onDeck} from './deck.mts'
import type {Pass} from '../station/print.mts'

type Page=ReturnType<typeof exposure>

export function drawing(row:number,input:Take){
  const page=exposure(row,input)
  const {plate,state}=picture(page,poseFor(page),'color')
  return {...plate,...state,...press(plate,{...page,...state},'signal')}
}

export function poseFor({t,take,tick}:Page){
  return tick<landfall||crossing(tick)||panorama(tick)?undefined:perform(t,take)
}

export function picture(page:Page,pose:Performance|undefined,pass:Pass){
  if(!pose&&pass!=='color')throw Error('Choose an actor exposure for a construction pass')
  const plate=pose?onDeck(pose,pass):exterior(page.tick)
  return {plate,state:signature(page,pose)}
}

function exterior(t:number){
  if(crossing(t))return chase(t)
  if(panorama(t))return part(t)==='answer'?reply(t):together(t)
  return outside(t)
}

function signature({tick}:Page,pose?:Performance){
  if(!pose)return {world:digest(String(tick)),shared:digest('horizon'+tick),part:tick<landfall?outsidePart(tick):part(tick)}
  const {oru,ama,camera,sun,lamp}=pose
  const story={tick,camera,sun,bar:lamp.bar,axis:lamp.axis,partner:actor(ama),
    wrists:[oru.actor.left.seat.wrist,oru.actor.right.seat.wrist],feet:oru.prints}
  const shared=digest(JSON.stringify(story))
  const world=digest(JSON.stringify({shared,oru:actor(oru)}))
  return {shared,world,part:part(tick)}
}
