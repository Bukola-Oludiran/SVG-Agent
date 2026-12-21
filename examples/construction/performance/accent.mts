/** Keep one actor and vary a few linked features. The reference gives
 * a direction and order of magnitude, not a universal face template.
 * Compare local differences in head heights, not absolute faces. */
import {avg,bench,fix,md,type Row,type Rules} from './bench.mts'
import {underJaw} from '../../../src/construction/under-jaw'
import {accents,accentFace,keepFeatures,changes,type AccentRule} from '../../../src/construction/accent'
import {faceStyle,headSurface,type FaceStyle} from '../../../src/construction/head'
import {orbitModel,browPath} from '../../../src/construction/orbital'
import {studyHead,headShapes} from '../../../src/construction/cast'
import {faceBeat,type Emotion} from '../../../src/construction/acting'
const levels=(text:string)=>Object.fromEntries(Object.entries(changes).map(([k,a])=>[k,a?text+' Use '+Math.round(a*100)+'%.':'Keep the base feature.'])) as Record<keyof typeof changes,string>
const rules:Rules<AccentRule>={
 kind:'accent',heading:'# Two variations on the same face\n\nRetain the eye centers and crown. Make a few coordinated edits on the head before turning it. Inspect the side view as well as the three-quarter view.',
 seed:keepFeatures,language:{
  bone:levels('Tune the jaw turn and the chin separately. Use the same stations when the jaw opens.'),
  arches:levels('For the angular study, lift the brow crest and the outer corner of the lid together.'),
  profile:levels('Let the nose tip settle and the chin move forward a fraction in the angular study.'),
  folds:levels('For the mature study, soften the underside of the jaw and set a single tapered curve below each open eye.'),
 },
 metric:'Manual studio offsets from the comparison on PDF 99–100. Score relative change in head heights. Sample the rear jaw at 13 heights and use the authored lower-lid line weight as a proxy. Score exp(−4 × mean absolute deviation / .05). Pass at error below .006 with the upper cheek within .005 of its base position. This is a geometric exercise, with no implied age or personality classifier.',
 trials:15,code:['accent.mts',...['accent','head','under-jaw','neck-contact','profile-form','orbital','acting','acting-policy','cast','cast-policy'].map(k=>'../../../src/construction/'+k+'.ts')],
}
const lab=bench(rules)
function measure(s:FaceStyle){
 const h=headSurface(s),p=h.planes!,q=orbitModel(s,h.globes!,1),b=browPath(h,s,q,1)
 const width=(y:number)=>2*p.width(p.yAt(y))
 const style=s.planes!.character
 const change=avg(Array.from({length:13},(_,i)=>{
    const v=-.493+.011*i,q=p.cranium(.5,p.yAt(v))
    return q[1]-underJaw(q,.5,v,style?.underChin??0)[1]
 }))
 return [width(-.32),width(-.43),b(.703,0)[1]-b(.01,0)[1],q.rim(1,true)[1]-q.rim(0,true)[1],
    p.tip,p.outline(p.chinY),change,.017*(style?.lowerLid??0),width(-.11)]
}
const goals={
 angular:[.026,-.008,.034,.016,-.012,.012,0,0,0],
 mature:[.034,.042,0,0,0,0,.027,.014,0],
}
const expressions:Record<string,Emotion[]>={train:['smile','question'],validation:['worry'],test:['alarm','anger','wry']}
const styles={train:[.38,.92],validation:[.6],test:[.713,1]}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const accent of accents)for(const [j,emotion] of expressions[tag]!.entries()){
  for(const [i,strength] of styles[tag].entries()){
    const shape=headShapes[(i+j+(tag==='train'?1:tag==='validation'?2:0))%4]!
    const input=faceStyle.parse({planes:{earAdvance:.086,tipLift:.009,chinSeat:.024,eyeRise:.003},
      expressive:.67+strength*.15,roundness:.681,eyeModel:'sphere',
      ...faceBeat({emotion,strength:tag==='train'&&j===0?0:strength*.81,lead:i?'left':'right'})})
    // Include a simple jaw without explicit width stations on one row.
    const subject=i===0&&j===0?input:studyHead(input,shape,strength)
    const base=measure(subject),targets=goals[accent],cache=new Map<string,number[]>()
    const options=lab.measure(cfg=>{
       const key=[cfg.bone,accent==='mature'?cfg.folds:cfg.arches+'/'+cfg.profile].join('/')
       if(!cache.has(key))cache.set(key,measure(accentFace(subject,{accent},cfg)))
       const v=cache.get(key)!
       const diffs=v.map((x,k)=>Math.abs(x-base[k]!-targets[k]!))
       const error=avg(diffs.filter((_,k)=>targets[k]!==0||k===8))
       return {soft:fix(Math.exp(-80*error)),hard:+(error<.006&&diffs[8]!<.005),error:fix(error),
        jaw:fix(avg(diffs.slice(0,2))),eye:fix(avg(diffs.slice(2,4))),profile:fix(avg(diffs.slice(4,6))),
        detail:fix(avg(diffs.slice(6,8))),cheek:fix(diffs[8]!)}
    })
    rows.push({family:accent,id:[accent,emotion,shape,strength].join('/'),hash:md({subject,accent}),options})
  }
 }
 lab.record(tag,rows)
}
