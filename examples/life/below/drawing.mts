/** The cut keeps film time. The performance can cross it. */
import {z} from 'zod'
import {digest} from '../../../src/film/storage/model.ts'
import {actor} from '../station/drawing.mts'
import {press} from '../lantern/press.mts'
import {exposure,type Page,type Take} from './score.mts'
import {listen} from './ama.mts'
import {deck} from './oru.mts'
import {renderPortrait} from './portrait.mts'
import {renderDeck} from './balcony.mts'
import {preview as first} from './race.mts'
import {preview as bridge} from './crossing.mts'
import {preview as find} from './find.mts'
import {preview as porthole} from './porthole.mts'
import {preview as open} from './window.mts'
import {preview as air} from './air.mts'
import {preview as last} from './finale.mts'

export const finish=z.enum(['lines','flat','color'])
type Finish=z.infer<typeof finish>
const exterior:Record<string,(t:number)=>ReturnType<typeof bridge>>={
  race:first,inversion:bridge,find,iris:open,hatch:open,drop:air,dive:air,lift:air,dawn:bridge,pair:last
}

function scene(page:Page,pass:Finish){
  const {t,take,part}=page
  if(part==='look'||part==='shade'||part==='release'){
    const f=deck(t)
    const pose={oru:actor(f.oru),ama:actor(f.ama),lamp:f.lamp.bar,key:f.key}
    return {plate:renderDeck(f,pass).drawing,pose}
  }
  if(part==='listen'||part==='knock'){
    const f=listen(page)
    return {plate:renderPortrait(f,pass).drawing,pose:{ama:actor(f.ama),key:f.key}}
  }
  if(pass!=='color')throw Error('Choose an actor exposure for this pass')
  if(part==='question'||part==='ripple')return {plate:porthole(t,pass,take.answerDelay)}
  const sample=exterior[part]
  if(!sample)throw Error('Unregistered shot '+part)
  return {plate:sample(t)}
}

export function art(t:number,take:Take,pass:Finish='color'){
  return scene(exposure(t,take),finish.parse(pass)).plate
}

export function drawing(t:number,input:Take){
  const page=exposure(t,input)
  const {plate,pose}=scene(page,'color')
  const {part,tick,local,take,action}=page
  const shared=digest(JSON.stringify({t,part,camera:plate.cam}))
  const world=digest(JSON.stringify({shared,action,pose}))
  const record={t,tick,local,take,action,part,world,shared}
  return {...plate,...record,...press(plate,record,'glass')}
}
