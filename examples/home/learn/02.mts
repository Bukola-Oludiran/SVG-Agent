import {anticipate,type Preparation} from '../../../src/motion/acting/anticipation.ts'
import {type Lesson,values,trace,interval,mag} from './exercises.mts'
import {engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Anticipation',kind:'intent',files:engine('anticipation','score'),
 teaching:'Let the eyes find the target first. Prepare a directional move with a short shift against it. Resolve the shift into the action.',
 metric:'Measure how long the gaze precedes the cue. Measure the opposite displacement, its readable duration and the lost distance at the action frame. Use 24 fps equivalents.',
 seed:{counter:'none',attention:'onCue'},
 language:{counter:{none:'Start directly from rest.',coil:'Gather against the move over a fraction of the action time. Scale the offset with weight.',windup:'Use a broad windup covering almost half the move.',twitch:'Use a short reflex before the cue.'},attention:{onCue:'Turn the eyes with the action.',lead:'Spot the target just before gathering the move.',early:'Find the target long before the action.'}},
 exercises:[['step','cast','jump'],['catch','strike'],['lift','dive']],
 grade(c,r){
   const j=['step','cast','jump','catch','strike','lift','dive'].indexOf(c.family)
   const fps=c.fps,u=fps/24,t=Math.round(.94*fps),length=[9,12,16,8,11,17,13][j]*u/c.speed,distance=c.scale*(j%2?1:-1)
   const prep=(frame:number)=>anticipate({frame,start:t,travel:distance,weight:c.load,duration:length,fps},r as Preparation)
   const dx=trace(t+1,i=>-prep(i).counter/distance)
   const depth=Math.max(...dx),span=dx.filter(v=>v>.25*depth).length/u
   const peak=(t-dx.indexOf(depth))/u,lead=(t-dx.findIndex((_,i)=>prep(i).aim>=.5))/u
   const gap=lead-peak,miss=mag([dx[t],dx[0]])
   const x=interval(depth,.10,.236)*6+interval(span,2,7)*.23+interval(peak,1.5,4.5)*.17
   const y=interval(lead,3,8)*.15+interval(gap,.6,4.9)*.11
   return values(Math.exp(-x-y-7*miss),x<.09&&y<.09&&miss<.001,{depth,span,lead,gap,peak,miss})
 }
}
