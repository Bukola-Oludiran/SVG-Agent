import {plan,inbetween,flutter,type Division,type Poses} from '../../../src/motion/acting/drawing-order.ts'
import {type Lesson,values,trace,delta,mag,rms,interval,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Straight ahead and pose to pose',kind:'drawingOrder',files:engine('drawing-order','score'),
 teaching:'Set the character poses first. Mark the extremes, connect them with intentional breakdown drawings, then draw light irregular details forward one frame at a time.',
 metric:'Measure missed extremes and in-between constraints against a drawing chart. Check endpoint overshoot and test whether an independent secondary trace has both variation and a low acceleration spike rate.',
 seed:{structure:'ends',accents:'copied'},
 language:{structure:{ends:'Use only the endpoints.',extremes:'Plot the strongest directional changes first.',breakdowns:'Also plan a breakdown where each turn changes character.'},accents:{copied:'Hold the light detail.',flow:'Develop detail from the position and speed in the preceding drawing with a seeded driving force.',scatter:'Give the detail a new random offset each frame.'}},
 exercises:[['ribbon','arm','skirt'],['run','turn'],['wing','vault']],
 grade(c,rule){
   const r=rule as Division,m=['ribbon','arm','skirt','run','turn','wing','vault'].indexOf(c.family)
   const fps=c.fps,n=Math.round(2.22*fps/c.speed),t=Math.round((.3+.02*m)*n),u=Math.round(.64*t),v=t+Math.round(.5*(n-t))
   const a=c.scale*(.87+.025*m)
   const guide:Poses={keys:[[0,0],[n,0]],extremes:[[t,a]],breakdowns:[[u,a*c.load*.29],[v,a*c.speed*.69]]}
   const poses=plan(guide,r)
   const d=trace(n+1,i=>inbetween(i,poses))
   const miss=mag([...guide.extremes!,...guide.breakdowns!].map(([f,x])=>(d[f]-x)/a))
   const overshoot=Math.max(...d)/a-1
   const strand=flutter(n,fps,c.seed,r),vibration=rms(delta(delta(strand)))*(fps/24)**1.32
   const variation=rms(delta(strand))*fps/24
   const loss=interval(variation,.085,.31)*7+interval(vibration,0,.23)*1.5
   return values(Math.exp(-1.85*miss-3*Math.max(0,overshoot)-loss),miss<.01&&overshoot<.015&&loss<.06,{miss,overshoot,vibration,variation})
 }
}
