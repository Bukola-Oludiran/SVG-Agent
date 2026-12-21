/** Integrate projected polygon areas, including actual occlusion by
 * other forms. Compare the distribution of paint contrasts with the
 * corresponding reference split. The assignment of quartiles to plane
 * changes and cast shadows is an explicit drawing convention. */
import {bench,avg,md,fix,type Row,type Rules} from './bench.mts'
import {easels,references,penFiles} from './easels.mts'
import {renderBoard} from '../../../src/construction/render'
import {prepareDrawing} from '../../../src/construction'
import {shadePlane,type LightPatch} from '../../../src/construction/spotting'
import {type V,type P,det,clamp} from '../../../src/construction/space'
import {positiveHalf} from '../../../src/construction/visibility'
import {blend} from '../../../src/construction/media'
import {weightPolicy} from '../../../src/construction/line-weight-policy'
import {angles,planes,drops,priorTone,type ToneRule} from '../../../src/construction/shadow-rule'

const rules:Rules<ToneRule>={
 kind:'value',heading:'# Light one drawing\n\nKeep the paper on upward turns. Group the broad face planes before drawing the edge of a shadow. Use the same direction for the shadow of the hat on a cheek and the hand on an apron.',
 seed:priorTone,language:{
  turn:{edge:'Start only at the grazing plane.',slight:'Let the lighter middle value run a short way into the light.',round:'Group the planes that begin to turn away from the key.',wide:'Move the lightest step well onto the lit side of the form.'},
  plane:{single:'Use one intermediate tone.',mist:'Keep both form steps very close to the paper.',quiet:'Use two restrained steps with a light core.',deep:'Leave the turning plane light, then deepen the core.',strong:'Use two strong notes with a dark core.'},
  cast:{off:'Use only the changes of plane.',soft:'Float a pale cast shape over the surface.',clear:'Make the cast shape a distinct middle value.',dark:'Place the cast shadow below the main form tone.',dense:'Use a very dark accent across the receiving surface.'}
 },
 metric:'Episode 6, local paint differences away from linework. Compare visible polygon absorption with the measured contrast distribution. Artist convention for the geometry test: keep the illuminated planes clear, use low to median contrast across a turn, and the upper quartile under a caster. Effective error = 50% area-weighted form error, 23% cast error, 27% contrast quantile error. Objective exp(−8 × error). Pass below .052 overall, cast <.069, form <.06. This does not measure perceived likeness.',
 trials:14,code:['shadow.mts',...penFiles,'../../../src/construction/touch.ts',...['shadow-rule','spotting','render','ink-policy','visibility','sun-view','media','line-weight','line-weight-policy','boundaries','face-partition'].map(k=>'../../../src/construction/'+k+'.ts')]
}
const lab=bench(rules)
const cuts=[...new Set([-1.01,-.121,.098,.27,.507,1.01,...Object.values(angles).flat()])].sort((a,b)=>a-b)
type Bin={normal:number,open:number,hidden:number}
const tint='#342846'
function area(q:P[]){
   let a=0
   for(let i=2;i<q.length;i++)a+=det(q[0]!,q[i-1]!,q[i]!)
   return Math.abs(a)*.5
}
function accumulate(bins:Bin[],{hold,face,areas,cast,normal}:LightPatch){
 if(hold)return
 const covered=cast===areas
 // Compute cumulative illuminated and occluded area at every possible
 // threshold. Subtract successive levels to get disjoint intervals.
 const low=Math.min(...normal),high=Math.max(...normal)
 const all=areas.reduce((a,q)=>a+area(q),0),under=covered?all:cast.reduce((a,q)=>a+area(q),0)
 if(under>all+1e-6)throw Error('A projected shadow escaped its receiver '+face.id+' '+under+' '+all)
 let a=0,c=0
 for(let i=0;i<bins.length;i++){
   const t=cuts[i+1]!
   if(low>=t)continue
   let f=all,v=under
   if(high>t){
      const div=shadePlane(face,normal.map(n=>t-n))
      const below=(p:P[][])=>p.reduce((h,q)=>h+area(positiveHalf(q,div)),0)
      f=below(areas);v=covered?f:below(cast)
   }
   const q=bins[i]!
   q.hidden+=Math.max(0,v-c)
   q.open+=Math.max(0,f-a-v+c)
   a=f;c=v
   if(high<=t)break
 }
}
const absorption=(weight:number)=>{
 const c=blend('#ffffff',tint,weight)
 const channel=(i:number)=>parseInt(c.slice(1+2*i,3+2*i),16)/255
 return 1-(.30*channel(0)+.59*channel(1)+.11*channel(2))
}
function grade(study:Bin[],rule:ToneRule,ref:number[]){
 const [a,b]=angles[rule.turn],[light,core]=planes[rule.plane]
 const castStrength=rule.cast==='off'?0:absorption(Math.max(core,drops[rule.cast]))
 const steps=new Map<number,number>()
 let total=0,exposed=0,obscured=0,form=0,cast=0,shade=0
 function put(contrast:number,x:number){
    if(contrast<.04||x<1e-14)return
    steps.set(contrast,(steps.get(contrast)??0)+x);shade+=x
 }
 const [p10,p25,p50,p75]=ref as [number,number,number,number,number]
 for(const {normal:n,open,hidden} of study){
   const target=n<-.121?p50:n<.098?p25:n<.27?p10:n<.507?.51*p10:0
   const value=absorption(n<a?(n<b?core:light):0)
   const blocked=rule.cast==='off'?value:castStrength
   total+=open+hidden
   exposed+=open;obscured+=hidden
   form+=Math.abs(value-target)*open
   cast+=Math.abs(blocked-p75)*hidden
   put(value,open);put(blocked,hidden)
 }
 if(!total||!exposed||!obscured)throw Error('Need an exposed form and a cast shadow.')
 form/=exposed;cast/=obscured
 const levels=[...steps].sort((u,v)=>u[0]-v[0])
 const read=(q:number)=>{
   let sofar=0
   for(const [ink,amount] of levels)if((sofar+=amount)>=q*shade)return ink
   return 0
 }
 const marks=[.1,.25,.5,.75,.9].map(read)
 const distance=avg(marks.map((k,j)=>Math.abs(k-ref[j]!)))
 const error=.50*form+.23*cast+.27*distance
 return {soft:fix(clamp(Math.exp(-8*error))),hard:Number(error<.052&&cast<.069&&form<.06),error:fix(error),
    form:fix(form),cast:fix(cast),contrast:fix(distance),half:fix(marks[2]!),dark:fix(marks[4]!),
    coverage:fix(shade/total),hidden:fix(obscured/total)}
}
for(const split of lab.splits){
 const ref=references(split),rows:Row[]=[]
 for(const [i,sample] of easels(split).entries()){
    const draft=sample.plan()
    const at=split==='train'?0:split==='validation'?1:2
    const key:V=[(i+at)%2?.571:-.695,.806+(i%3)*.069,.858+.083*at]
    const plan={...draft,spot:{...draft.spot,pass:'finish' as const,key,weights:weightPolicy,
       shadows:{recipe:{turn:'round' as const,cast:'clear' as const,plane:'quiet' as const},tint}}}
    const {board}=prepareDrawing(plan)
    const bins:Bin[]=cuts.slice(0,-1).map((n,j)=>({normal:(n+cuts[j+1]!)/2,open:0,hidden:0}))
    renderBoard(board,'',undefined,stamp=>accumulate(bins,stamp))
    const options=lab.measure(cfg=>grade(bins,cfg,ref.contrast))
    rows.push({id:sample.id,hash:md(plan),family:sample.family,options})
    console.log(sample.id,board.faces.length,Object.values(options)[0]!.hidden,Object.keys(options).length)
 }
 lab.record(split,rows)
}
