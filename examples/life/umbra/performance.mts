import type {Page} from './score.mts'
import {passengers} from './deck.mts'
import {swing} from './swing.mts'

export type Performance=ReturnType<typeof perform>

export function perform({part,t}:Page){
  if(part==='swing'||part==='steady')return {kind:'cabin',pose:swing(t)} as const
  if(['brake','flash','aim','between','breath'].includes(part))return {kind:'deck',pose:passengers(t)} as const
  return {kind:'exterior'} as const
}
