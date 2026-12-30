import {drag,type Overlap} from '../../../src/motion/acting/drag.ts'
import {type Lesson,values,trace,mag,interval,engine} from './exercises.mts'
import {ramp} from '../../../src/motion/acting/score.ts'
export const lesson:Lesson={
 name:'Follow through and overlapping action',kind:'drag',files:engine('drag','score','../core','../schema'),
 teaching:'Lead with the body. Let a loose part trail it, pass through the rest position and settle. Estimate the lag separately near the joint and at the tip.',
 metric:'Measure the time between root and tip half-crossings, overshoot after a stop, drag on the move, and residual vibration after a second.',
 seed:{response:'weld',chain:'uniform'},
 language:{response:{weld:'Rotate every part together.',ring:'Drive a lightly damped oscillator.',settle:'Use moderate damping and scale natural frequency with stiffness.'},chain:{uniform:'Follow as one piece.',distal:'Soften the response with distance from the attachment.',reverse:'Let the attachment drag more than the tip.'}},
 exercises:[['ponytail','coat','reed'],['flag','cloak'],['plume','pendant']],
 grade(c,rule){
   const r=rule as Overlap,j=['ponytail','coat','reed','flag','cloak','plume','pendant'].indexOf(c.family)
   const dt=c.fps/24,fps=c.fps,stop=Math.round(dt*(9+1.1*j)/c.speed),flex=Math.sqrt(c.load)*(.94+.018*j)
   const x=trace(2*fps+stop,t=>c.scale*ramp(t,Math.round(.08*fps),stop))
   const near=drag(x,fps,flex,0,r),far=drag(x,fps,flex,1,r)
   const pass=(a:number[])=>a.findIndex((v,i)=>v+x[i]>=.5*c.scale)
   const lag=(pass(far)-pass(near))/dt,overshoot=Math.max(...far.slice(stop))/c.scale
   const settled=mag(far.slice(stop+fps))/c.scale
   const behind=-Math.min(...far.slice(0,stop))/c.scale
   const err=interval(lag,.68,4.14)*.49+interval(overshoot,.035,.21)*6+interval(behind,.148,.87)*2.3+17*settled
   return values(Math.exp(-err),lag>.5&&overshoot>.025&&overshoot<.26&&behind>.13&&settled<.021,{lag,overshoot,behind,settled})
 }
}
