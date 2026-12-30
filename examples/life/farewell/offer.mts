import {type V,type FaceKey,at,mix,ease,blink} from '../station/company.mts'
import type {Direction} from './score.mts'
import {thought} from './pause.mts'
import {invention} from './lift.mts'

const falter:FaceKey[]=[
  [570,'worry',.956,.012],[583,'protest',.48,.048],[596,'question',.929,.128],
  [603,'worry',.788,.071],[608,'worry',.641,.016],[620,'question',.828,.083],
  [633,'worry',.927,.044],[647,'worry',.916,0],[672,'hush',.477,.067],
  [693,'hush',.41,.063],[742,'worry',.68,.086],[778,'worry',.634,.018],[801,'question',.693,.142]]
const reassure:FaceKey[]=[
  [570,'smile',.491,.033],[584,'hush',.398,.162],[598,'smile',.315,.021],
  [610,'worry',.564,.044],[622,'smile',.38,.134],[638,'smile',.628,.037],
  [657,'smile',.527,.073],[685,'hush',.473,.096],[724,'worry',.795,.142],
  [749,'worry',.67,.123],[778,'worry',.634,.018],[801,'question',.693,.142]]

function hesitation(t:number,other:V){
  const k=at(t)
  const start=thought(570,'doubt',other)
  const focus=mix(start.focus,other,ease(t,574,581)-ease(t,601,606)+ease(t,612,616))
  const breath=k([570,start.breath],[587,1.092],[602,.29],[617,.58],[639,-.626],[659,.166])
  const curl=k([570,start.curl],[601,.541],[614,.756],[633,.563],[659,.343])
  const close=k([570,start.blink],[583,.064],[598,.017],[604,.53],[609,.146],[625,0],[659,.167])
  return {keys:falter,focus,breath,curl,blink:Math.max(close,blink(t,580,641))}
}

export function offer(t:number,d:Direction,marks:{other:V,lamp:V}){
  const next=invention(t,marks.other,marks.lamp)
  if(t>=795)return next
  if(d==='concern'){
    const release=ease(t,570,589)
    const curl=.098+(next.curl-.098)*release
    return {...next,keys:reassure,blink:next.blink+(1-release)*.081,curl}
  }
  const start=hesitation(t,marks.other),k=ease(t,639,673)
  const bridge=(key:'breath'|'curl'|'blink')=>start[key]+k*(next[key]-start[key])
  return {...next,keys:falter,focus:mix(start.focus,next.focus,k),
    breath:bridge('breath'),curl:bridge('curl'),blink:bridge('blink')}
}
