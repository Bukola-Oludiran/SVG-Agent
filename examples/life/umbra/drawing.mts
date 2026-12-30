/** Select the exposure before applying any finish or selecting levels. */
import {digest} from '../../../src/film/storage/model.ts'
import {actor} from '../station/drawing.mts'
import {press} from '../lantern/press.mts'
import {exposure,finish,type Page,type Take,type Finish} from './score.mts'
import {perform,type Performance} from './performance.mts'
import {promenade} from './promenade.mts'
import {cabin} from './cabin.mts'
import {beamShot} from './beam.mts'
import {preview as bookend} from './ends.mts'
import {preview as signal} from './beacon.mts'
import {preview as railway} from './river.mts'

export function drawing(t:number,take:Take){
  const page=exposure(t,take)
  const {plate,state}=picture(page,perform(page),'color')
  return {...plate,...state,...press(plate,{...page,...state},'shadow')}
}

export function art(t:number,take:Take,pass:Finish='color'){
  const page=exposure(t,take)
  return print(page,perform(page),finish.parse(pass))
}

export function picture(page:Page,pose:Performance,pass:Finish){
  const plate=print(page,pose,pass)
  const shared=digest(JSON.stringify({t:page.t,part:page.part,camera:plate.cam}))
  const world=digest(JSON.stringify({shared,pose:signature(pose)}))
  return {plate,state:{world,shared,part:page.part}}
}

function print(page:Page,pose:Performance,pass:Finish){
  if(pose.kind==='cabin')return cabin(pose.pose,pass)
  if(pose.kind==='deck')return page.part==='between'?beamShot(pose.pose,pass):promenade(pose.pose,pass)
  if(pass!=='color')throw Error('Choose an actor exposure for a construction pass')
  if(['parting','shadow'].includes(page.part))return bookend(page.t)
  if(['gulf','span','cross'].includes(page.part))return railway(page.t)
  return signal(page.t)
}

function signature(p:Performance){
  if(p.kind==='exterior')return p.kind
  if(p.kind==='cabin')return {sena:actor(p.pose.sena),lamp:p.pose.lamp}
  const {oru,ama,lamp}=p.pose
  return {oru:actor(oru),ama:actor(ama),bar:lamp.bar,axis:lamp.axis}
}
