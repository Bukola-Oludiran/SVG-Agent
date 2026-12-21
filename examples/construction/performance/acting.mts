/** Compare expression landmarks on a living head to a neutral pose of
 * the SAME head. Widths retain the artist's model-specific proportions.
 * The diagrams are never inputs to rendering and no panels are stored. */
import {avg,bench,fix,md,type Row,type Rules} from './bench.mts'
import {emotions,gain,faceBeat,withoutActing,type ActingRule,type Emotion} from '../../../src/construction/acting'
import {headSurface,faceStyle,type FaceStyle} from '../../../src/construction/head'
import {browPath,orbitModel} from '../../../src/construction/orbital'
import {oralModel} from '../../../src/construction/oral'
import {frame,sub,type V} from '../../../src/construction/space'
import {oruBody} from '../figure/poses'
const levels=(phrase:string)=>Object.fromEntries(Object.entries(gain).map(([k,n])=>[k,n?phrase+' Use '+Math.round(100*n)+'% of the cue.':'Apply no additional travel.'])) as Record<keyof typeof gain,string>
const rules:Rules<ActingRule>={
 kind:'acting',heading:'# Act inside one head\n\nKeep the sockets, jaw hinge and dental arch specific to the actor. Carry every mark with the face. Reverse the leading side for the other eyebrow.',
 seed:withoutActing,language:{
   brows:levels('Separate the inner brow from its crest. Let the inner ends rise for worry and fall for anger.'),
   eyelids:levels('Open the upper lid or lift the cheek over the lower part of the sphere.'),
   lip:levels('Turn the corners around the upper teeth. Set the width with the pull of the cheeks.'),
   part:levels('Open the mandible and part the lips as a pair. A pucker brings the corners closer.')},
 metric:'PDF 97–98. Compare brow stations, eye apertures, mouth width, opening and both corners. Project residuals on the turned head. Lower mean absolute discrepancy in interocular units is better. Objective is exp(−9 × error). Pass below 0.055 overall and below 0.094 in each group. Stylized targets, not an emotion recognition test.',
 trials:14,code:['acting.mts','../figure/poses.ts',...['acting','expression','head','orbital','eyes','profile-form','mandible','oral','oral-layout','space'].map(k=>'../../../src/construction/'+k+'.ts')],
}
const lab=bench(rules)
// Approximate manual readings. Inner and crest heights in hundredths of
// interocular span. Aperture and lip width use ratios to the resting face.
// Gap and corner heights use hundredths of interocular span. An indistinct
// seam is coded as a small interval around closed, not a row of teeth.
type Observation=[number,number,number,number,number,number,number,number,number,number]
const reading:Record<Emotion,Observation>={
 //     right brow  left brow eye R & L   width  gap corner R/L
 anger:[  7, 30,    7, 30,   .78,.78,   .99,     0, -4,-2],
 protest:[32, 43,  32, 43,  1.14,1.14,  .98,    10, -1, 0],
 worry:[ 42, 29,   42, 29,  1.12,1.12,  .94,     3, -2,-4],
 question:[25,47,  21, 29,   .96,.82,   1.04,    0,  8, 3],
 smile:[ 19, 32,   19, 32,   .92,.92,   1.19,    1,  7, 8],
 alarm:[ 56, 57,   56, 57,  1.42,1.42,  .95,    23, -4,-4],
 hush:[  36, 55,   36, 55,  1.34,1.34,  .82,     6,  1, 2],
 wry:[   25, 42,   17, 32,   .73,.6,    1.06,    1, -2,10],
}
function read(s:FaceStyle){
 const h=headSurface(s),ball=h.globes!,mouth=oralModel(h.planes!,s)
 const side=(d:number)=>{
    const eye=orbitModel(s,ball,d),b=browPath(h,s,eye,d)
    return {near:b(.063,0)[1]-eye.c[1],crest:b(.703,0)[1]-eye.c[1],
         open:sub(eye.rim(.47,true),eye.rim(.47,false))[1]}
 }
 const lip=mouth.inside(.5,0),corner=(t:number)=>mouth.inside(t,0)[1]-lip[1]
 return {D:ball.origin(1)[0]*2,L:side(1),R:side(-1),W:mouth.width*2,
   gap:mouth.inside(.5,1)[1]-mouth.inside(.5,-1)[1],low:corner(0),high:corner(1)}
}
const casts={
 train:[[.41,1.015,1.09,.94,.95],[.92,.964,.98,1.08,1.05],[.71,1.12,.912,1.13,.97]],
 validation:[[.812,.917,1.09,.91,.89],[.372,1.047,.98,1.038,1.12]],
 test:[[.857,1.07,.95,.95,1.16],[.606,1.124,1.05,1.03,.904],[.948,.973,1.06,1.05,1.068],[]],
}
const views:Record<string,V[]>={train:[[0,0,0],[-18,7,13]],validation:[[26,-17,12],[-29,15,-14]],
 test:[[37,17,-11],[-32,-26,19],[21,29,-25]]}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const [i,[expressive,eye,eyeSpacing,eyeOpening,mouthWidth]] of casts[tag].entries()){
  const model=i===3?'Oru':'head'+i
  const rest=faceStyle.parse(i===3?{...oruBody().face,smile:0,mouth:0,purse:0,mouthTilt:0,blink:0,lids:{}}:
    {expressive,eye,planes:{eyeSpacing,eyeOpening,mouthWidth}})
  const n=read(rest)
  for(const emotion of emotions){
   const cases=views[tag]!.map((turn,j)=>{
     const f=frame([0,0,0],turn)
     const lead=(i+j)%2?'left' as const:'right' as const
     const id=[tag,model,emotion,j].join('-')
     const options:Record<string,ReturnType<typeof measure>>={}
     const scale=(p:V)=>Math.hypot(...f.vector(p).slice(0,2))/n.D
     const x=scale([1,0,0]),y=scale([0,1,0])
     function measure(m:ReturnType<typeof read>){
       const [a,b,c,d,e,g,w,h,lo,hi]=reading[emotion]
       const [right,left,r,l]=lead==='right'?[m.R,m.L,m.low,m.high]:[m.L,m.R,m.high,m.low]
       const abs=Math.abs,D=n.D/100
       const brow=y*avg([right.near-a*D,right.crest-b*D,left.near-c*D,left.crest-d*D].map(abs))
       const lid=y*avg([right.open-e*n.R.open,left.open-g*n.L.open].map(abs))
       const mouth=avg([x*abs(m.W-w*n.W),y*abs(m.gap-h*D),y*abs(r-lo*D),y*abs(l-hi*D)])
       const error=(4*brow+2*lid+4*mouth)/10
       return {soft:fix(Math.exp(-9*error)),error:fix(error),hard:+(error<.055&&Math.max(lid,brow,mouth)<.094),
           brow:fix(brow),lid:fix(lid),mouth:fix(mouth)}
     }
     rows.push({id,family:emotion,hash:md({rest,turn,emotion,lead}),options})
     return {lead,measure,options}
   })
   for(const cfg of lab.configs){
      for(const lead of ['left','right'] as const){
        const geometry=read({...rest,...faceBeat({emotion,lead},cfg)})
        for(const c of cases)if(c.lead===lead)c.options[lab.key(cfg)]=c.measure(geometry)
      }
   }
  }
 }
 lab.record(tag,rows)
}
