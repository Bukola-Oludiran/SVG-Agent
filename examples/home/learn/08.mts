import {gesture,type Emphasis} from '../../../src/motion/acting/gesture.ts'
import {ramp} from '../../../src/motion/acting/score.ts'
import {type Lesson,values,trace,interval,delta,mag,total,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Secondary action',kind:'secondary',files:engine('gesture','score'),
 teaching:'Give the actor a small voluntary gesture with an emotional purpose. Time it to support the primary action. Leave room to notice it.',
 metric:'Check the relative excursion and screen clearance of a hand gesture. Measure how much of the gesture occurs during the focal action and how long it reads before the release. This is a visibility test. A viewer must judge intent.',
 seed:{scale:'absent',entry:'together'},
 language:{scale:{absent:'Leave the free hand still.',support:'Use a little over one quarter of the primary excursion.',equal:'Make the gesture as large as the main movement.'},entry:{together:'Emphasize both gestures at once.',after:'Start the smaller gesture as the first one settles.',trailing:'Wait until the response is almost over.'}},
 exercises:[['greeting','fear','pride'],['rage','regret'],['comfort','doubt']],
 grade(c,r){
   const j=['greeting','fear','pride','rage','regret','comfort','doubt'].indexOf(c.family)
   const fps=c.fps,u=fps/24,cue=Math.round(.72*fps),duration=(8+j*.86)*u/c.speed,release=cue+duration*1.66
   const amplitude=c.scale*(.65+.31*c.load)
   const g=trace(Math.ceil(release+duration*2),frame=>gesture({frame,fps,cue,duration,release,amplitude},r as Emphasis))
   const d=delta(g).map(Math.abs),extent=mag(g)/amplitude
   const occupied=d.map((s,i)=>s*(1-ramp(Math.abs(i+.5-cue)/duration,.14,.45)))
   const conflict=total(occupied)/Math.max(1,mag(g)),read=g.filter((v,i)=>v>.15*amplitude&&i<release).length/duration
   const gap=.46+.1*Math.sin(c.angle*Math.PI/180)-extent
   const loss=interval(extent,.163,.34)*5+interval(read,.72,1.46)*1.52+interval(conflict,0,.11)*2+interval(gap,.085,1)*2
   return values(Math.exp(-loss),extent>.14&&extent<.41&&conflict<.14&&gap>.083&&read>.66,{extent,conflict,gap,read})
 }
}
