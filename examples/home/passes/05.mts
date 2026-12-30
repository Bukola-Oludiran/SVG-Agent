import type {Action} from '../block.mts'
import {drag,type Overlap} from '../../../src/motion/acting/drag.ts'
export const name='Follow through and overlapping action'
export function apply(rows:Action[],rule:Overlap){
 const trail=(read:(r:Action)=>number,flex:number,r:number)=>drag(rows.map(read),24,flex,r,rule)
 const weight=(d:Action)=>d.shoulder[0]-.38*(d.e.lift+d.shoulder[1])+d.e.roll*1.62
 const hair=(d:Action)=>d.e.roll+.76*d.e.pitch-.15*(d.shoulder[1]+d.e.lift)
 const head=(d:Action)=>d.nod+d.roll+.11*(d.glove[1]+1.79*d.knee+d.air[1])
 const rump=(d:Action)=>d.roll+.131*(d.glove[1]+1.79*d.knee+d.air[1])+d.tail*.74
 const pend=trail(weight,.7,1),lock=trail(weight,.76,.51)
 const mass=trail(hair,.84,.36),knot=trail(hair,1,.36),length=trail(hair,1.18,1)
 const crest=trail(head,.8,.88),tail=trail(rump,.86,.98)
 const limit=(v:number,n:number)=>n*Math.tanh(v/n)
 for(const d of rows){
   const i=d.f
   d.pendant=-d.e.roll-limit(pend[i]!*.47,23)
   d.e.drift=limit(-lock[i]!*.3,11)
   d.bun=limit(.84*mass[i]!,6.6)
   d.silk=limit(knot[i]!*.79,15)
   d.tip=limit(-(length[i]!-knot[i]!)*5,34)
   d.crest=limit(crest[i]!*.82,21)
   d.tail+=limit(tail[i]!*.93,19)
 }
}
