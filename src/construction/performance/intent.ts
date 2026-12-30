/** Retain the blocking while changing what an actor is thinking. */
import {type V,mix} from '../space'
import {type Marks,cue} from '../winding/timing'
import {swingHand} from '../travel/runner'
import type {HandSpec} from '../handoff/hand'
import type {FaceKey} from '../response/acting'

export type Intention={
  expression:FaceKey[]
  breath:Marks
  fingers:Marks
  attention:Marks
  lids:Marks
}
export type MarksInSpace={task:V,partner:V}

export function intention(frame:number,track:Intention,marks:MarksInSpace){
  const read=(keys:Marks)=>cue(frame,...keys)
  return {
    focus:mix(marks.task,marks.partner,read(track.attention)),
    keys:track.expression,blink:read(track.lids),time:frame,
    breath:read(track.breath),curl:read(track.fingers)
  }
}

/** Apply the same wrist transform to a different glove articulation. */
export function flexHand(actor:Parameters<typeof swingHand>[0],rest:HandSpec,curl:number){
  if(!(curl>=0&&curl<=1))throw Error('Use a finger curl from zero to one')
  return {...rest,...swingHand(actor,rest.side,curl)}
}
