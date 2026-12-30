/** Schedule in exposures. Each line's own cues start at zero. */
import {parseVoiceSheet} from '../../../src/film/voice.ts'
import score from './timing.json' with {type:'json'}
import {type Direction,range,part} from './score.mts'

type Name='Doubt'|'Concern'|'Goodbye'
function track(id:Name){
  const sheet=parseVoiceSheet(score[id])
  const speaker=id==='Goodbye'?'Ama':'Oru'
  if(sheet.id!==id||sheet.fps!==range.fps||sheet.speaker!==speaker)
    throw Error('Wrong recording or clock for '+id)
  return sheet
}
export const voices={Doubt:track('Doubt'),Concern:track('Concern'),Goodbye:track('Goodbye')}
if(voices.Doubt.words!==voices.Concern.words||voices.Doubt.hash===voices.Concern.hash)
  throw Error('Use the same line and two distinct readings')

export function exchange(direction:Direction){
  const {first,pause}=score
  const offer=direction==='doubt'?voices.Doubt:voices.Concern
  const reply=first+offer.frames+pause
  checkLine(first,offer.frames,'offer')
  checkLine(reply,voices.Goodbye.frames,'reply')
  if(!Number.isInteger(pause)||pause<=0)throw Error('Hold between the lines')
  return {oru:{first,...offer},ama:{first:reply,...voices.Goodbye}}
}

function checkLine(first:number,frames:number,shot:string){
  if(!Number.isInteger(first)||first<range.start||first+frames-1>range.end||
     part(first)!==shot||part(first+frames-1)!==shot)
    throw Error('Place the recording inside the '+shot+' shot')
}
