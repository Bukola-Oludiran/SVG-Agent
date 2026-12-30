import {speechAt,type Line} from '../../../src/construction/performance/speech.ts'
import {exchange} from './dialogue.mts'
import {lens} from './lens.mts'
export {part} from './score.mts'
import {type V,type FaceKey,cast,blink,mix,ease,norm} from '../station/company.mts'
import {carried} from './hold.mts'
import {exposure,type Take} from './score.mts'
import {reply} from './confession.mts'
import {departing} from './wave.mts'
import {offer} from './offer.mts'
import {watching} from './answer.mts'
import {thought} from './pause.mts'
import {type TimedBody,inventor,watchmaker,carry,listen} from './blocking.mts'

const fading:FaceKey[]=[
  [421,'smile',.468,.149],[442,'hush',.49,.138],[479,'worry',.846,.019],
  [524,'worry',.737,.024],[570,'worry',.69,.044]
]

function partner(p:TimedBody,other:V,{lamp,line}:{lamp:V,line:Line}){
  const t=p.t
  if(t<421){
    const face=departing(t).listen
    return cast(p,listen(p),{...face,focus:p.place.local(face.focus),eyeTravel:.227,levelGaze:true})
  }
  if(t>=795){
    const face=watching(t,other,lamp)
    return cast(p,listen(p),{...face,focus:p.place.local(face.focus),eyeTravel:.269,levelGaze:true})
  }
  if(t>570){
    const face=reply(t,other,line)
    return cast(p,listen(p),{...face,focus:p.place.local(face.focus),eyeTravel:.218,levelGaze:true})
  }
  const mark=mix([9,13,18],[-.096,3.66,2.66],ease(t,433,463))
  const focus=p.place.local(mix(mark,other,ease(t,544,595)))
  return cast(p,listen(p),{time:t,keys:fading,blink:blink(t,455,532),focus,eyeTravel:.227,levelGaze:true})
}

export function perform(row:number,input:Take){
  const {tick:t,take}=exposure(row,input)
  const lamp=carried(t)
  const friend=watchmaker(t)
  const decision=t<421?departing(t).decision:t<=570?thought(t,take.direction,friend.eye):
    offer(t,take.direction,{other:friend.eye,lamp:lamp.center})
  const lead=inventor(t,decision.breath,take.direction)
  const lines=exchange(take.direction)
  const face={...decision,speech:speechAt(lines.oru,t),focus:lead.place.local(decision.focus),eyeTravel:.322,levelGaze:true}
  const oru=cast(lead,carry(lead,lamp,decision.curl),face)
  const ama=partner(friend,inventor(t,0).eye,{lamp:lamp.center,line:lines.ama})
  const camera=lens(t)
  const sun=norm([-.726,.694,.923])
  return {t,oru,ama,lamp,camera,sun}
}

export type Performance=ReturnType<typeof perform>
