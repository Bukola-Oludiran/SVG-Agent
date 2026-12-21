/** Second motion exercise. Keep the first run on record. The target is
 * the same drawing. New proportions and viewpoints test repeatability. */
import {avg,bench,fix,md,type Rules,type Row} from './bench.mts'
import {poseBeat} from '../../../src/construction/dynamics'
import {follow,simpleFlight,fallingPose,type FlightRule} from '../../../src/construction/flight'
import {figureItem,figurePose,type Figure} from '../../../src/construction/pose'
import {camera,frame,distance2,lerp2,clamp,type P,type V} from '../../../src/construction/space'
import {oruBody} from '../figure/poses'
const levels=(v:string)=>Object.fromEntries(Object.entries(follow).map(([k,q])=>[k,q?v+' Use '+Math.round(q*100)+'% of that change.':'Keep the first pass.'])) as Record<keyof typeof follow,string>
const rules:Rules<FlightRule>={
 kind:'flight',heading:'# Throw the figure back\n\nLet the hips travel ahead of the face. Open a gap in front of the eyes. Keep the work from the first study.',
 seed:simpleFlight,language:{flight:levels('Tip the airborne figure back around the hips and oppose the rotation through the legs.'),
 turn:levels('Turn the ribs across the pelvis while the head recovers.'),hands:levels('Separate the paths of the hands in depth.'),
 knees:levels('Set different folds at the knees. Carry the toes around with the shins.')},
 metric:'Same nine landmark errors as the first motion study on PDF 62, plus 0.085 × crowding of the eyes by the arms. The objective is exp(−2 × combined error). Hard pass below 0.25 landmark error with at least half the eye clearance.',
 code:['flight.mts','../../../src/construction/flight.ts','../../../src/construction/dynamics.ts','../../../src/construction/motion-policy.ts','../../../src/construction/lumbar.ts','../../../src/construction/pose.ts'],
 trials:16,
}
const lab=bench(rules)
const original=[[421,203],[558,174],[478,110],[435,60],[447,116],[375,65],[323,297],[395,294],[446,325],[541,323]] as P[]
function register(q:P[]){
 const a=q[0]!,r=distance2(a,q[1]!)
 return q.slice(1).map(([x,y]):P=>[(x-a[0])/r,(y-a[1])/r])
}
const lens={train:[[57,1],[65,-4],[75,5]],validation:[[61,4],[71,-8]],test:[[54,6],[60,-7],[68,2],[72,-3],[79,8]]}
const builds={
 train:[[7.52,.98],[7.97,1.08],[7.32,.9]],validation:[[7.45,1.06],[8.05,.948]],
 test:[[7.8,1.048],[7.07,1.17],[8.3,.921],[7.24,.912]],
}
for(const tag of lab.splits){
 const rows:Row[]=[]
 for(const [i,[heads,build]] of builds[tag].entries()){
   const actor:Figure=figureItem.parse(i===3?{...oruBody(),physique:{template:'female'}}:
    {type:'figure',id:'study',heads,build,physique:{template:['neutral','male','female'][i]},neck:{}})
   const d=i%2||i===2?-1:1
   const lead=d<0?'right':'left'
   const far=d<0?'left':'right'
   const input=poseBeat(actor,{beat:'recoil',lead})
   const goal=register(original.map(([x,y])=>[x*d,-y]))
   const scenes=lens[tag].map(([az,el])=>{
     const cam=camera({projection:'orthographic',span:2,azimuth:d*az!,elevation:el})
     const options:Row['options']={}
     const id=[actor.id,i,az,el].join('-')
     rows.push({id,options,family:i===3?'Oru':actor.physique!.template,hash:md({actor,lead,cam:cam.view})})
     return {cam,options}
   })
   for(const cfg of lab.configs){
     const f=fallingPose(input,lead,1,cfg)
     const p=figurePose(f)
     const m=frame(f.at,f.rotate,f.scale)
     const j=(n:string)=>m.point(p.joints[n]!)
     const eye=m.point(p.head.point([0,.01,.36]))
     const points=['skull',lead+'Elbow',lead+'Wrist',far+'Elbow',far+'Wrist',far+'Knee',far+'Ankle',lead+'Knee',lead+'Ankle'].map(j)
     for(const {options,cam} of scenes){
       const q=register([m.at,...points].map(cam.plot))
       const error=avg(q.map((a,k)=>distance2(a,goal[k]!)))
       const gap=(a:V,b:V,r:number)=>{
          const u=cam.plot(a),v=cam.plot(b),e=cam.plot(eye)
          const t=clamp(((e[0]-u[0])*(v[0]-u[0])+(e[1]-u[1])*(v[1]-u[1]))/(distance2(u,v)**2||1))
          if(cam.depth(eye)+r<(1-t)*cam.depth(a)+t*cam.depth(b))return 1
          return clamp((distance2(e,lerp2(u,v,t))-r)/.34)
       }
       const clear=Math.min(...[lead,far].flatMap(k=>[gap(j(k+'Shoulder'),j(k+'Elbow'),.216),gap(j(k+'Elbow'),j(k+'Wrist'),.169)]))
       options[lab.key(cfg)]={soft:fix(Math.exp(-2*(error+.085*(1-clear)))),error:fix(error),clear:fix(clear),hard:+(error<.25&&clear>=.5)}
     }
   }
 }
 lab.record(tag,rows)
}
