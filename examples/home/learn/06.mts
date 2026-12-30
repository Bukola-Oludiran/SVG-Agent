import {type Spacing,distanceFraction} from '../../../src/motion/acting/spacing.ts'
import {type Lesson,trace,delta,interval,mag,values,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Slow in and slow out',kind:'spacing',files:engine('spacing','score'),
 teaching:'Compare spacing during a deliberate move with spacing into a collision. Build speed away from rest, bunch the drawings as the actor settles, and keep the speed needed to take a load.',
 metric:'Normalize frame spacing by the mean step for that distance and duration. Check deliberate start and finish speed, maximum interior speed, step changes and final collision velocity.',
 seed:{rest:'even',arrival:'brake'},
 language:{rest:{even:'Use constant spacing for a move between rests.',taper:'Reduce the first and last gaps. Allow a broad middle run.',snap:'Place nearly all travel in the middle.'},arrival:{brake:'Ease to a full stop just above the contact.',coast:'Use constant spacing into impact.',fall:'Keep acceleration into impact and absorb it afterwards.'}},
 exercises:[['reach','step','raise'],['pour','strike'],['bow','catch']],
 grade(c,r){
   const j=['reach','step','raise','pour','strike','bow','catch'].indexOf(c.family)
   const n=Math.max(5,Math.round(c.fps*(.36+.051*j)/c.speed))
   const distance=c.scale*Math.cos(c.angle*Math.PI/180)
   const spacing=(m:'deliberate'|'collision')=>delta(trace(n+1,i=>distance*distanceFraction(i/n,r as Spacing,m))).map(v=>v*n/distance)
   const v=spacing('deliberate'),w=spacing('collision')
   const ends=(v[0]+v[n-1])/2,middle=mag(v),hit=w[n-1],jump=mag(delta(v))*n
   const error=2*interval(ends,.1,.49)+interval(middle,1.21,1.7)+.11*interval(jump,1,6)+2.35*interval(hit,1.12,1.56)
   return values(Math.exp(-error),ends<.51&&middle>1.2&&middle<1.72&&hit>1.12&&hit<1.65,{ends,middle,hit,jump})
 }
}
