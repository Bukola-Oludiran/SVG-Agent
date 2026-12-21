/** Measure projected widths and surface ownership on complete triangles.
 * Loosely measured target proportions from PDF 79 (closed hand), 80
 * (open hand and overhead figure), 81 (knee), 82 (sole). The drawings
 * have no calibrated camera. Depth multipliers are artistic choices. */
import {bench,fix,md,pairs,type Rules,type Row,type Split} from './bench.mts'
import {scene} from './solid.mts'
import {depthSubjects,advancingPose,type DepthSubject,type Approach} from '../../../src/construction/advance'
import {lensCandidates,rankLenses,lensRules,type NearRule} from '../../../src/construction/near'
import {figureItem,figurePose,type Figure} from '../../../src/construction/pose'
import {bootLast} from '../../../src/construction/boot'
import {camera,clamp,distance2,frame,dist,type V} from '../../../src/construction/space'
import {oruBody} from '../figure/poses'
const rules:Rules<NearRule>={
 kind:'depth',heading:'# Drive a form toward the viewer\n\nKeep the actor fixed. Move the eye in three dimensions. Compare a near cross section to the head and protect the face.',
 seed:{size:'largest',axis:'short',face:'turn',support:'skip'},
 language:{
    size:{skip:'Ignore apparent size.',hint:'Give the planned width a slight preference.',aim:'Match the planned width and allow a little more depth.',bold:'Prioritize the width of the approaching cross section.',largest:'Prefer the strongest near-to-far scale change.',depth:'Seek the planned change in depth scale.'},
    axis:{skip:'Ignore projected length.',short:'Prefer a short axis.',stack:'Look directly along the axis.',read:'Foreshorten the limb and leave an offset between its ends.',sweep:'Favor a strong overlap with a visible offset.'},
    face:{skip:'Make no exception for the face.',turn:'Show the face at a turn.',gap:'Keep the approaching form clear of the eyes.',eyes:'Protect both the face angle and the opening around the eyes.',strict:'Reject a crowded or hidden face before refining the angle.'},
    support:{skip:'Ignore the rest of the figure.',space:'Allow space for the trailing extremities and the trunk.',ends:'Give the other limbs distinct exits.',stay:'Separate the limbs and keep the lens moderate.',easy:'Give a longer lens preference.'}
 },
 weights:lensRules,trials:16,
 metric:'Score on complete triangle projections. 48% apparent size, 17% overlap along the action, 17% face visibility, 10% leading surface visibility and 8% trailing limbs. Hard pass requires size within a factor of 1.28, projection below 60%, at least 86% visible head area, at least 76% near form and no clip. A head-first study uses head-to-ankle magnification in place of width.',
 code:['depth.mts','solid.mts','../figure/poses.ts',...['near','apparent','boot','hip-seam','advance','pose','dynamics','motion-policy','flight','flight-policy','figure','limb-section','extremities','space','torso'].map(t=>'../../../src/construction/'+t+'.ts')],
}
const lab=bench(rules),vocab=pairs(rules.seed,rules.language)
const ratio:Record<DepthSubject,number>={fist:1.34,palm:1.53,sole:1.59,knee:1.27,head:2.44}
const builds={
 train:[[7.52,1,.81,1,0],[7.82,.94,.773,.96,6],[8.13,1.082,.84,1.05,-7],[7.35,.922,.72,.896,12]],
 validation:[[7.67,.979,.805,1.088,5],[7.96,.898,.768,.91,-5]],
 test:[[7.24,.912,.786,1,0],[8.37,1.132,.904,1.138,8],[7.11,1.072,.756,.943,-9],[7.62,.944,.726,.979,13]],
}
function make(tag:Split,focus:DepthSubject,i:number){
 const [heads,build,handSize,footSize,yaw]=builds[tag][i]!
 const side=i===1?'outside':i===2?'inside':'either'
 const lead=(i+(tag==='validation'?1:0))%2?'left':'right'
 const opts:Approach={focus,lead,side}
 const oru=tag==='test'&&i===0
 const draft=figureItem.parse({...oru?oruBody():{id:'actor',type:'figure',faceDetail:'compact',neck:{},face:{hair:'none',eyeModel:'sphere'}},
    physique:{template:oru?'female':['neutral','female','male','female'][i]},heads,build,handSize,footSize,
    garment:'unitard',shoes:{height:.51+.009*i},face:oru?{...oruBody().face,hair:'coils'}:{hair:'none',eyeModel:'sphere'}})
 const base=advancingPose(draft,opts)
 base.twist+=yaw!
 base.head[0]-=yaw!*.48
 base.ribTilt+=yaw!*.61
 const key=lead+(focus==='fist'||focus==='palm'?'Arm':'Leg') as 'leftArm'|'rightArm'|'leftLeg'|'rightLeg'
 base[key].swing+=yaw!*.43
 const actor=figureItem.parse(base)
 return {opts,actor}
}
function evidence(actor:Figure,request:Approach){
 const {focus,lead='right'}=request
 const p=figurePose(actor),m=frame(actor.at,actor.rotate,actor.scale),knee=m.point(p.limbs[lead].leg.joint)
 const leg=frame(p.limbs[lead].leg.tip,actor[`${lead}Leg`].foot,actor.footSize)
 const tread=bootLast(lead==='left'?1:-1).tread
 const foot=(v:number)=>m.point(leg.point(tread(.582,v,0)))
 const hand=focus==='palm'||focus==='fist'
 const fall=focus==='head'
 const prefix=lead+(hand?'-arm-hand-':'-leg-foot-')
 const shell:V[]=[]
 const study=scene({items:[actor]},(id,_,v)=>{
   if(id==='head-cranium')shell.push(v)
   if(id.startsWith('head-'))return 1
   if((hand||focus==='sole')&&id.startsWith(prefix))return 2
   if(focus==='knee'&&dist(v,knee)<.29*actor.build)return 2
   if(id.includes('-hand-'))return id.startsWith('left')?3:4
   if(id.includes('-foot-'))return id.startsWith('left')?5:6
   return 0
 })
 if(!shell.length)throw Error('Missing skull volume')
 const has=(i:number)=>i!==(lead==='left'?3:4)+(hand?0:2)||fall||focus==='knee'
 const original=lensCandidates(actor,request)
 const drafts=original.rows
 const attainable=new Set([drafts[0]!.id])
 // Only score candidates that at least one rule can return. Preserve
 // candidate order for identical scores. No reward enters this pruning.
 if(lab.task==='test'){
    for(const cfg of lab.configs)attainable.add(rankLenses(drafts,cfg)[0]!.id)
 }else for(const cfg of vocab)attainable.add(rankLenses(drafts,cfg)[0]!.id)
 let k=0
 const options=drafts.filter(d=>attainable.has(d.id)).map(d=>{
   const cam=camera(d.view),r=study.render(cam,224)
   let l=Infinity,h=-Infinity
   for(const v of shell){
     const x=cam.plot(v)[0]
     l=Math.min(l,x);h=Math.max(h,x)
   }
   const width=(h-l)*r.size/2
   const measure=fall?d.gain:hand?r.width(2)/width:focus==='sole'?distance2(cam.plot(foot(-1)),cam.plot(foot(1)))*r.size/(2*width):
       Math.sqrt(4*r.all[2]!/Math.PI)/width
   const loss=Math.abs(Math.log(Math.max(.0001,measure)/ratio[focus]))
   const face=r.seen(1)
   const leadVisible=fall?face:r.seen(2)
   const visible=[3,4,5,6].filter(has).map(i=>r.seen(i))
   const limbs=visible.reduce((x,y)=>x+y)/visible.length
   const compress=clamp(1-Math.abs(d.short-.307)/.538)
   const score=.48*Math.exp(-2.6*loss)+.17*compress+.17*face+.1*leadVisible+.08*limbs
   if(![score,measure,leadVisible,face].every(Number.isFinite))throw Error('Bad surface sample')
   k++
   return {id:d.id,features:d.features,soft:fix(r.clipped?0:score),hard:+(!r.clipped&&loss<Math.log(1.28)&&d.short<.6&&face>=.86&&leadVisible>=.76),
     measured:fix(measure),goal:ratio[focus],loss:fix(loss),face:fix(face),visible:fix(leadVisible),other:fix(limbs),short:fix(d.short),
     gain:fix(d.gain),fov:fix(d.view.fov),clipped:+r.clipped}
 })
 if(!k)throw Error('Empty view')
 return {options,faces:study.faces,count:drafts.length}
}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const focus of depthSubjects){
   if(lab.task==='probe'&&process.argv[4]&&!process.argv[4].split(',').includes(focus))continue
   for(const i of builds[tag].keys()){
      const {actor,opts}=make(tag,focus,i)
      const row=evidence(actor,opts),id=[focus,actor.id,i].join('-')
      console.log(tag,id,row.count,row.options.length,row.faces,row.options[0]!.soft,Math.max(...row.options.map(o=>o.soft)))
      rows.push({id,family:focus,hash:md({actor,opts}),...row})
      if(lab.task==='probe')break
   }
 }
 lab.record(tag,rows)
}
