/** Keep media out of the rendering loop. Check each source before delivery. */
import {readFileSync} from 'node:fs'
import {type VoiceSheet,parseVoice} from '../../../src/film/voice.ts'
import {voices} from './dialogue.mts'

export function verifyRecording(sheet:VoiceSheet,bytes:Buffer){
  parseVoice({...sheet,wav:bytes.toString('base64')})
}

function read(sheet:VoiceSheet){
  const bytes=readFileSync(new URL('voices/'+sheet.id+'.wav',import.meta.url))
  verifyRecording(sheet,bytes)
  return {sheet,bytes}
}

export function recordings(){
  return {Doubt:read(voices.Doubt),Concern:read(voices.Concern),Goodbye:read(voices.Goodbye)}
}
