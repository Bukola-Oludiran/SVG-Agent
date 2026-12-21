/** Four original head and body studies. The camera, hair, colors and
 * names cannot tell these forms apart in the objective. Reserve one
 * permutation of the 4x4 combinations for the final examination. */
import {avg,bench,fix,md,type Rules,type Row} from './bench.mts'
import {studyHead,studyBuild,plainCast,contrast,headShapes,bodyShapes,type CastRule} from '../../../src/construction/cast'
import {headSurface,faceStyle} from '../../../src/construction/head'
import {figureItem,figurePose} from '../../../src/construction/pose'
import {torsoModel} from '../../../src/construction/torso'
import {dist} from '../../../src/construction/space'
import {faceBeat,type Emotion} from '../../../src/construction/acting'
const levels=(phrase:string)=>Object.fromEntries(Object.entries(contrast).map(([k,n])=>[k,n?phrase+' Mix at '+Math.round(n*100)+'%.':'Keep the starting proportions.'])) as Record<keyof typeof contrast,string>
const rules:Rules<CastRule>={
 kind:'cast',heading:'# Design a cast\n\nStudy the silhouette without names, hair or clothes. Choose a skull, a frame and anatomy independently. Check the same design from another angle.',
 seed:plainCast,language:{
   outline:levels('Set vault, temple, socket and cheek on the same continuous curve. Fit eye spacing to the width of the mask.'),
   jaw:levels('Turn the jaw into the chin at its own width. Keep that width on the moving jaw.'),
   profile:levels('Match the turn of the nose and chin to a side design, then seat the lips between them.'),
   stature:levels('Set height in head lengths before posing.'),
   girth:levels('Vary the rib cage, waist and pelvis together. Let the neck and upper arms follow.')},
 metric:'PDF 42–46 and 91. Approximate frontal breadths and head counts, supplemented by original lateral briefs. Two errors, averaged in normalized units. Score exp(−4 × error). A pass needs the nearest intended outline and build, head error below 0.065 and frame error below 0.13. This compares dimensions, not people identifying a face.',
 trials:16,code:['cast.mts',...['cast','profile-form','pose','torso','trunk-sections','head','acting','acting-policy','orbital','proportions'].map(k=>'../../../src/construction/'+k+'.ts')],
}
// Four widths at y = +.16, −.11, −.32, −.43 as fractions of the
// construction height. Conservative readings for the long shape keep
// room for the fitted eyes. The last two numbers are *our* variants
// for nose and chin depth relative to the brow vertical.
const targets=[
 [.775,.77,.742,.542,.102,.008],
 [.542,.496,.416,.263,.122,-.034],
 [.654,.765,.693,.44,.063,-.039],
 [.713,.642,.483,.304,.082,-.017],
]
// Stature, rib cage, narrow waist and high hip, in heads. These are
// design briefs interpreted from the diagrams, never anatomical norms.
const frames=[[8,1.24,.878,1.423],[8.27,1.838,1.068,1.34],[5.89,1.93,1.473,1.646],[5.02,2.269,2.047,2.072]]
const errors=(x:number[],y:number[],coeff:number[])=>avg(x.map((a,k)=>Math.abs(a-y[k]!)*coeff[k]!))
const headError=(a:number[],b:number[])=>errors(a,b,[1,1,1,1,1.75,1.75])
const bodyError=(a:number[],b:number[])=>errors(a,b,[.29,.59,.66,.62])
const variants={train:[0,2],validation:[1],test:[3]}
const phases:Record<string,Emotion[]>={train:['question'],validation:['smile'],test:['anger','alarm']}
const lab=bench(rules)
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const [i,shape] of headShapes.entries())for(const offset of variants[tag]){
   const j=(i+offset)%4,frame=bodyShapes[j]!
   for(const [t,template] of (['female','male','neutral'] as const).entries())for(const emotion of phases[tag]!){
     const base=figureItem.parse({id:'actor',type:'figure',physique:{template},neck:{},heads:7.29+.14*t,build:.926+.052*t})
     const rest=faceStyle.parse({planes:{earAdvance:.086,temple:1.013-.02*t,chinWidth:.956+.037*t},jaw:.989+t*.01,
       ...faceBeat({emotion,lead:i%2?'left':'right',strength:.813+.078*t}),expressive:.667+.093*t})
     const heads=new Map<string,number[]>(),torsos=new Map<string,number[]>()
     const id=[shape,frame,template,emotion].join('-')
     const options=lab.measure(cfg=>{
        const k=[cfg.outline,cfg.jaw,cfg.profile].join('/'),l=[cfg.stature,cfg.girth].join('/')
        if(!heads.has(k)){
          const h=headSurface(studyHead(rest,shape,1,cfg)).planes!
          const widths=[.16,-.11,-.32,-.43].map(y=>2*h.width(h.yAt(y)))
          heads.set(k,[...widths,h.outline(h.tip)-h.plumb,h.outline(h.chinY)-h.plumb])
        }
        if(!torsos.has(l)){
          const fig=studyBuild(base,frame,1,cfg)
          const p=figurePose(fig),m=torsoModel(p)
          torsos.set(l,[2*p.joints.crown![1],...[.73,.316,.048].map(t=>dist(m.at(t,.25),m.at(t,.75)))])
        }
        const face=targets.map(q=>headError(q,heads.get(k)!)),body=frames.map(q=>bodyError(q,torsos.get(l)!))
        const head=face[i]!,build=body[j]!,error=(head+build)/2
        const matchHead=+(face.indexOf(Math.min(...face))===i),matchBody=+(body.indexOf(Math.min(...body))===j)
        return {soft:fix(Math.exp(-4*error)),error:fix(error),head:fix(head),build:fix(build),matchHead,matchBody,
          hard:+(head<.065&&build<.13&&matchHead&&matchBody)}
     })
     rows.push({id,family:shape,options,hash:md({shape,frame,base,rest})})
   }
 }
 lab.record(tag,rows)
}
