import type {Action} from '../block.mts'
import {gesture,type Emphasis} from '../../../src/motion/acting/gesture.ts'
export const name='Secondary action'
export function apply(rows:Action[],rule:Emphasis){
 for(const d of rows){
   const support=(cue:number,duration:number,release:number,amplitude=1)=>
     gesture({frame:d.f,fps:24,cue,duration,release,amplitude},rule)
   // She briefly protects him after the call. Fingers under the fixed
   // index tuck in. She relaxes the grip as she lets out her breath.
   const first=support(24,7,30)
   const hold=support(46,15,74)
   d.thumb=22*first+36*hold
   d.curl=29*first+51*hold-10*support(82,8,95)
   const breath=support(46,10,60)
   d.shoulder[1]-=breath*26
   d.e.nearBrow+=breath*.63
   d.e.farBrow+=breath*.16
   d.e.purse+=breath*.37
   d.exhale=support(82,10,96,3.4)
   d.e.squint+=d.exhale*.122
   d.e.tilt+=d.exhale*.074
   d.e.lift+=d.exhale*6
 }
}
