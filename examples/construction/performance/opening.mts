/** A second, stricter depth exercise. The first pass can hide much of
 * the body even when its leading cross section is the right size. */
import {bench,avg,md,fix,type Rules,type Row} from './bench.mts'
import {scene} from './solid.mts'
import {type Approach,advancingPose,depthSubjects} from '../../../src/construction/advance'
import {openingDrafts,openingRules,lensOnly,type OpeningRule} from '../../../src/construction/depth-space'
import {figureItem,figurePose,type Figure} from '../../../src/construction/pose'
import {bootLast} from '../../../src/construction/boot'
import {type V,frame,dot,sub,mix,clamp,dist,distance2,camera} from '../../../src/construction/space'
import {oruBody} from '../figure/poses'
const rules:Rules<OpeningRule>={
 kind:'opening',heading:'# Leave room behind the approaching form\n\nAfter establishing the depth change, check the space around the near contour and identify the far hand, chest and feet.',
 seed:lensOnly,weights:openingRules,
 language:{
 keep:{first:'Keep the original depth ranking.',width:'Keep the measured size of the near form.',firm:'Protect the scale and the depth ranking together.',light:'Allow more variation around the original size.'},
 torso:{skip:'Ignore the near outline in relation to the body.',lift:'Check for an opening in front of the chest.',body:'Leave the abdomen and rib cage visible.',edge:'Put part of the near contour against open paper.',keep:'Check the trunk and the near outline before choosing the strongest view.'},
 limbs:{skip:'Do not check the other limbs.',ends:'Let the other hand and feet finish in open space.',windows:'Keep some projection of the long axis of the body.',spread:'Open the trailing limbs while preserving the torso length.'},
 view:{skip:'Use any viewing angle.',turn:'Favor a three-quarter head.',lens:'Avoid stretching the edges with an excessively wide lens.',balanced:'Check both the yaw of the face and the lens angle.'}},
 trials:16,
 metric:'Combined score on fresh triangle masks. 29% scale match, 14% projection, 12% head, 8% leading form, 16% torso, 12% other extremities, 9% near outline. Hard pass requires retained depth targets and 65% visible trunk. A diving figure may overlap its own chest.',
 code:['opening.mts','solid.mts','../figure/poses.ts',...['near','near-policy','apparent','depth-space','advance','pose','figure','boot','hip-seam','torso','dynamics','flight'].map(v=>'../../../src/construction/'+v+'.ts')],
}
const lab=bench(rules)
const sets={train:[[7.53,.936,11],[7.91,.973,3],[8.15,1.071,-5],[7.32,1.026,-12]],
 validation:[[7.44,1.05,-2],[7.69,.99,8]],
 test:[[7.24,.912,5],[7.98,1.109,14],[7.12,.945,-8],[8.35,1.08,1]]}
function measure(s:Figure,opt:Approach){
 const {focus,lead='left'}=opt,hand=focus==='fist'||focus==='palm',dive=focus==='head'
 const {rows}=openingDrafts(s,opt)
 const pose=figurePose(s),f=frame(s.at,s.rotate,s.scale)
 const knee=f.point(pose.limbs[lead].leg.joint)
 const cross=frame(pose.limbs[lead].leg.tip,s[`${lead}Leg`].foot,s.footSize)
 const tread=bootLast(lead==='left'?1:-1).tread
 const ankle=(k:number)=>f.point(cross.point(tread(.582,k,0)))
 const spine=f.point(pose.joints.ribcage!),axis=sub(spine,f.at)
 const head:V[]=[]
 const m=scene({items:[s]},(id,_,q)=>{
   if(id==='head-cranium')head.push(q)
   if(id.startsWith('head-'))return 1
   if(focus==='knee'&&dist(q,knee)<.29*s.build)return 2
   if(id.startsWith(lead+'-arm-hand-')&&hand||id.startsWith(lead+'-leg-foot-')&&focus==='sole')return 2
   if(id.includes('-hand-'))return id.startsWith('left')?3:4
   if(id.includes('-foot-'))return id.startsWith('left')?5:6
   if(id==='trunk'&&dist(q,mix(f.at,spine,clamp(dot(sub(q,f.at),axis)/dot(axis,axis))))<.86*s.scale)return 7
   return 0
 })
 const options=rows.map(q=>{
    const cam=camera(q.view),r=m.render(cam,204)
    let l=Infinity,h=-Infinity
    for(const v of head){const x=cam.plot(v)[0];l=Math.min(l,x);h=Math.max(h,x)}
    const width=(h-l)*r.size/2
    const measured=dive?q.gain:hand?r.width(2)/width:focus==='sole'?
      distance2(cam.plot(ankle(1)),cam.plot(ankle(-1)))*r.size/(2*width):Math.sqrt(4*r.all[2]!/Math.PI)/width
    const target={fist:1.34,palm:1.53,sole:1.59,knee:1.27,head:2.44}[focus]
    const error=Math.abs(Math.log(Math.max(.00001,measured)/target))
    const size=Math.exp(-2.6*error),short=clamp(1-Math.abs(q.short-.307)/.538)
    const actor=r.seen(1),near=r.seen(dive?1:2),body=r.seen(7)
    const ends=avg([3,4,5,6].filter(k=>r.all[k]!>0).map(r.seen))
    const edge=r.edge(dive?1:2),trunk=dive?.5+.5*body:body
    const merit=size*.29+short*.14+actor*.12+near*.08+trunk*.16+ends*.12+edge*.09
    const keep=error<Math.log(1.28)&&q.short<.6&&actor>=.86&&near>=.76&&!r.clipped
    const ok=keep&&(body>=.65||dive)
    const soft=(r.clipped?0:merit*(keep?1:.69))
    return {id:q.id,features:q.features,soft:fix(soft),hard:+ok,depth:+keep,visible:fix(near),
     seen:fix(actor),body:fix(body),other:fix(ends),edge:fix(edge),scale:fix(measured),gain:fix(q.gain),short:fix(q.short)}
 })
 return {options,n:m.faces}
}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const focus of depthSubjects){
   for(const [i,[heads,build,yaw]] of sets[tag].entries()){
      const lead=i%2?'left':'right'
      const isOru=tag==='test'&&i===0
      const s=figureItem.parse({...(isOru?oruBody():{type:'figure',id:'study',neck:{}}),
        face:isOru?{...oruBody().face,hair:'coils'}:{hair:'none',eyeModel:'sphere'},garment:'unitard',heads,build,
        physique:{template:isOru?'female':['neutral','male','female','neutral'][i]},handSize:.786+(i-1)*.02,
        footSize:1+.029*(i-2),shoes:{height:.531}})
      const opts:Approach={focus,lead}
      const a=advancingPose(s,opts)
      a.head[0]+=yaw!*.51
      a.ribTilt+=yaw!*.56
      a.lean-=yaw!*.48
      a.twist+=yaw!
      const actor=figureItem.parse(a),result=measure(actor,opts)
      const id=[focus,actor.id,i].join('-')
      console.log(tag,id,result.options.length,result.options[0]!.soft,Math.max(...result.options.map(q=>q.soft)))
      rows.push({id,family:focus,hash:md({actor,opts}),...result})
   }
 }
 lab.record(tag,rows)
}
