/** Coordinates read by hand from four constructions. Pelvis and skull set the
 * scale. Entries are in an arbitrary local page frame with Y down. These are
 * estimates of intent, not a motion capture dataset or independent ratings. */
import {poseBeat,quietMotion,type MotionRule,accentScale,type Accent} from '../../../src/construction/dynamics'
import {figureItem,figurePose,balanceOf,type Figure} from '../../../src/construction/pose'
import {camera,distance2,lerp2,type Camera,type P} from '../../../src/construction/space'
import {studyAction} from '../../../src/construction/action'
import {oruBody} from '../figure/poses'
import {avg,bench,fix,md,type Rules,type Split,type Row} from './bench.mts'
const refs={
 sprint:{page:61,az:-69,lead:'right',dots:[[346,223],[512,131],[538,224],[586,168],[370,89],[328,134],[470,296],[329,314],[262,313],[139,376]]},
 recoil:{page:62,az:68,lead:'left',dots:[[421,203],[558,174],[478,110],[435,60],[447,116],[375,65],[323,297],[395,294],[446,325],[541,323]]},
 point:{page:64,az:-5,lead:'left',dots:[[310,197],[304,49],[388,93],[447,101],[213,143],[278,169],[235,282],[192,376],[380,284],[436,374]]},
 akimbo:{page:64,az:168,lead:'left',dots:[[241,534],[233,397],[176,479],[221,518],[311,483],[271,517],[283,621],[311,728],[196,620],[173,732]]}
} as const
type Family=keyof typeof refs
const use=(k:string,v:string)=>Object.fromEntries(Object.entries(accentScale).map(([word,factor])=>
 [word,factor===0?'Keep the first '+k+'.':v+' Use '+Math.round(factor*100)+'% of the proposed accent.'])) as Record<Accent,string>
const rules:Rules<MotionRule>={
 kind:'motion',heading:'# Stage a whole action\n\nKeep the lengths of the arms and legs. Read the sweep of the head, the opposition of the limbs and the support together.',
 seed:quietMotion,language:{
   spine:use('torso angle','Counterturn the ribs above the hips. Carry the head with the chest.'),
   reach:use('arm swing','Extend the arm beat through the elbow. Open the space under the other arm.'),
   lift:use('lead leg','Gather the opposite knee and fold the lower leg. In a held pose, widen the stance.'),
   trail:use('trailing leg','Finish the line through the trailing ankle. Allow a planted knee to soften.'),
 },metric:'Mean projected placement error of the skull, both elbows, wrists, knees and ankles in pelvis-to-skull units. Register the pelvis and scale only. Smaller is better. The objective is exp(−2 × mean error). Hard pass below 0.25 with valid support and bone lengths.',
 code:['motion.mts','../../../src/construction/dynamics.ts','../../../src/construction/pose.ts','../../../src/construction/lumbar.ts','../../../src/construction/girdle.ts','../../../src/construction/action.ts','../figure/poses.ts'],
 trials:15,
}
const lab=bench(rules)
const bodies=(tag:Split):Figure[]=>{
 const model=(heads:number,build:number,template:'female'|'male'|'neutral',shoulders:number,hips:number)=>
   figureItem.parse({type:'figure',id:'actor',heads,build,physique:{template},shoulders,hips,neck:{}})
 if(tag==='train')return [model(7.8,1,'neutral',1.68,1.31),model(8.1,1.05,'male',1.84,1.35),model(7.55,.95,'female',1.59,1.32)]
 if(tag==='validation')return [model(7.93,.92,'female',1.55,1.24),model(7.44,1.1,'male',1.73,1.23)]
 return [figureItem.parse({...oruBody(),physique:{template:'female'}}),model(7.02,1.14,'neutral',1.87,1.46),model(8.4,.885,'male',1.64,1.16)]
}
const views={train:[[0,0],[9,4],[-8,-5]],validation:[[4,7],[-14,-3]],test:[[12,-8],[-17,9],[2,-4],[-7,10]]}
function normalized(q:P[]){
 const base=q[0]!,unit=distance2(base,q[1]!)
 return q.slice(1).map(p=>{
   const v=lerp2(base,p,1/unit)
   return [v[0]-base[0],v[1]-base[1]] as P
 })
}
function readings(actor:Figure,family:Family,flip:boolean){
 const ref=refs[family]
 const lead=flip?(ref.lead==='right'?'left':'right'):ref.lead
 const far=lead==='right'?'left':'right'
 const target=normalized(ref.dots.map(([x,y]):P=>[flip?-x:x,-y]))
 const names=['pelvis','skull',lead+'Elbow',lead+'Wrist',far+'Elbow',far+'Wrist',far+'Knee',far+'Ankle',lead+'Knee',lead+'Ankle']
 const draft=(rule:MotionRule)=>poseBeat(actor,{beat:family,lead},rule)
 const read=(s:Figure)=>{
   const p=figurePose(s)
   const expected=s.heads/2-.255*s.footSize
   const residual=Math.max(...Object.values(p.limbs).flatMap(({arm,leg})=>
      [[arm,s.heads*.178,s.heads*.149],[leg,expected*.51,expected*.49]].flatMap(v=>{
         const [a,b,c]=v as [typeof arm,number,number]
         const d=(p:number[],q:number[])=>Math.hypot(...p.map((t,i)=>t-q[i]!))
         return [Math.abs(d(a.root,a.joint)-b),Math.abs(d(a.joint,a.tip)-c)]
      })))
   const balance=balanceOf(p,s.support)
   const stable=s.phase==='airborne'||(balance.state==='within'&&Math.abs(p.joints.leftHeel![1]-p.joints.rightHeel![1])<1e-5)
   return (cam:Camera)=>{
     const q=normalized(names.map(n=>cam.plot(p.joints[n]!)))
     const errors=q.map((a,i)=>distance2(a,target[i]!))
     const error=avg(errors),ok=stable&&residual<1e-8
     return {soft:fix(ok?Math.exp(-2*error):0),hard:+(error<.25&&ok),error:fix(error),axis:fix(errors[0]!),
      arms:fix(avg(errors.slice(1,5))),knees:fix(avg([errors[5]!,errors[7]!])),ankles:fix(avg([errors[6]!,errors[8]!])),stable:+stable,residual}
   }
 }
 return {read,draft,lead,az:ref.az*(flip?-1:1)}
}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const family of Object.keys(refs) as Family[]){
  if(family==='akimbo'&&tag!=='test')continue
  for(const [i,actor] of bodies(tag).entries()){
   const flip=i===1
   const {read,draft,lead,az}=readings(actor,family,flip)
   const make=lab.configs.map(v=>[lab.key(v),read(draft(v))] as const)
   for(const [j,offset] of views[tag].entries()){
      const cam=camera({projection:'orthographic',span:10,azimuth:az+offset[0]!*(flip?-1:1),elevation:offset[1]})
      const options=Object.fromEntries(make.map(([k,s])=>[k,s(cam)]))
      if(tag==='test'){
        const before=draft(quietMotion)
        const intent=family==='sprint'?'drive':family==='recoil'?'recoil':'brace'
        const old=studyAction({camera:cam.view,items:[before]},{lead,intent})
        options.previous=read(figureItem.parse(old.plan.items[0]))(cam)
      }
      rows.push({id:[family,actor.id,i,j].join('-'),family,options,hash:md({actor,lead,family,view:cam.view})})
   }
   console.log(tag,family,actor.heads)
  }
 }
 lab.record(tag,rows)
}
