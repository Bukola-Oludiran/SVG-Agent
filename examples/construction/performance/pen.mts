import {bench,md,type Rules,type Row} from './bench.mts'
import {easels,references,penFiles} from './easels.mts'
import {priorWeight,type WeightRule} from '../../../src/construction/line-weight'
import {widthsFor,compareWidths} from './widths.mts'
const nibsText=(name:string)=>({
 prior:'Retain the earlier '+name+' strokes.',
 hairline:'Use a hairline with fine points for '+name+'.',
 light:'Give '+name+' a light stroke with a small swell after the midpoint.',
 medium:'Place more weight at the centre of '+name+' and release it into a quick point.',
 broad:'Press a little more over '+name+' and ease back slowly at each end.',
 full:'Use a full swell with one long pressure change for '+name+'.'
})
const rules:Rules<WeightRule>={
 kind:'pressure',heading:'# Draw with changing line weight\n\nStart with the form. Keep the pressure change through an overlap. Use separate weights for the outer edge, a nearer edge over another form, and a fold or crease.',
 seed:priorWeight,language:{outside:{
  prior:'Use the previous silhouette brush.',
  steady:'Make a fine, steady pass around the outside.',
  round:'Lean into the shaded side of a turn. Lift on the brighter side.',
  lift:'Turn a flat nib across the edge and ease pressure towards the light.',
  swing:'Lean strongly into the lower turn and release near the key.'},
  overlap:nibsText('overlapping edges'),fine:nibsText('interior marks')},
 metric:'Compare five width quantiles by role with Pepper & Carrot episode 6. Divide by a typical outer stroke. In the reference, a change of local paint is a proxy for an overlap. Measure alpha integrals in Krita and the distance between path rails in SVG. Separate nominal line size from variation. Score exp(−3 × average absolute error). Pass under .16 and no role above .25. The targets are distributions, not matched strokes.',
 trials:14,code:['pen.mts','widths.mts',...penFiles,'../../../src/construction/touch.ts',...['line-weight','brush','media','ink-policy','spotting','render','visibility','boundaries'].map(k=>'../../../src/construction/'+k+'.ts')]
}
const lab=bench(rules)
for(const tag of lab.splits){
 const target=references(tag),rows:Row[]=[]
 for(const sample of easels(tag)){
    const plan=sample.plan(),{widths,weight}=widthsFor(plan)
    const options=lab.measure(rule=>compareWidths(target,widths(rule,'outside'),widths(rule,'overlap'),widths(rule,'fine'),weight))
    rows.push({id:sample.id,hash:md(plan),family:sample.family,options})
    console.log(sample.id,Object.keys(options).length)
 }
 lab.record(tag,rows)
}
