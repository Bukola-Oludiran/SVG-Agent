/** A second pass. Leave the silhouette, gaze, painted shapes and any
 * expressly authored pressure sequence unchanged. Isolate variation
 * caused by nib angle, stroke weight and a closed turn of the wrist. */
import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {bench,md,type Rules,type Row} from './bench.mts'
import {easels,references,penFiles} from './easels.mts'
import {winterViews,winterReference} from './winter.mts'
import {widthsFor,compareWidths} from './widths.mts'
import {priorWeight} from '../../../src/construction/line-weight'
import {weightPolicy} from '../../../src/construction/line-weight-policy'
import {noTouch,type Touch} from '../../../src/construction/touch'

const rules:Rules<Touch>={
 kind:'touch',
 heading:'# Carry pressure through a turn\n\nKeep the outer edge and the expression. Draw a loop through the hidden part of the form. Let the pen lift without losing contact.',
 seed:noTouch,
 language:{
  edge:{same:'Keep the existing pressure at overlaps.',oval:'Use an oval nib at overlaps.',flat:'Turn a flat nib at overlaps.',
        broad:'Use the full broad edge at overlaps.',full:'Keep the overlap full through a flat turn.'},
  fine:{same:'Keep the previous size on small marks.',slight:'Ease the pen a little on small marks.',
        light:'Use a lighter pen inside the form.',delicate:'Use the narrowest pen inside the form.'},
  angle:{same:'Keep the present nib angle.',oval:'Use a gentle oval turn on inside lines.',flat:'Show the turn of a flat nib inside the form.',
         broad:'Let interior lines vary from a point to the broad edge.',wide:'Use the widest range of angles inside the form.'},
  loop:{same:'Carry the same load around a closed line.',once:'Press and release once around a ring.',twice:'Press and release twice around a ring.',
        soft:'Release a little earlier on each half of a ring.',deep:'Lift well clear of the full width twice around a ring.'}
 },
 metric:'Same line test as the first pressure exercise. Preserve silhouette and authored expression strokes. Select on episode 6 pages 6 and 7. Check transfer on twelve new poses and episode 5 pages 1 to 3. Pass under .16 average error and below .25 for each role. Each reference page contributes equally.',
 trials:16,code:['touch.mts','winter.mts','holiday.py','widths.mts',...penFiles,...['touch','line-weight','line-weight-policy','brush','media','ink-policy','spotting','render','visibility','boundaries'].map(k=>'../../../src/construction/'+k+'.ts')]
}
const task=bench(rules)
for(const tag of task.splits){
 const held=tag==='test'
 const target=held?winterReference():references(tag)
 const observations:unknown[]=[],rows:Row[]=[]
 for(const sample of held?winterViews():easels(tag)){
   const plan=sample.plan(),{widths,weight}=widthsFor(plan)
   const apply=(rule:typeof weightPolicy,touch?:Touch)=>{
     const a=widths(rule,'outside',touch),b=widths(rule,'overlap',touch),c=widths(rule,'fine',touch)
     return {a,b,c,score:compareWidths(target,a,b,c,weight)}
   }
   const options=task.measure(t=>apply(weightPolicy,t).score)
   rows.push({id:sample.id,hash:md(plan),family:sample.family,options})
   if(held)observations.push({id:sample.id,plan:md(plan),weight,
        initial:apply(priorWeight),first:apply(weightPolicy),selected:apply(weightPolicy,task.selected)})
   console.log(sample.id,Object.keys(options).length)
 }
 task.record(tag,rows)
 if(held)writeFileSync(join(task.root,'widths.json'),JSON.stringify({target,observations},null,2)+'\n',{flag:'wx'})
}
