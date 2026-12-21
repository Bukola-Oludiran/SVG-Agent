// Rank oblique views from landmarks. The ranker sees only the skeleton,
// never the renderer masks used to train and test this choice.
import {type ConstructionPlan,constructionSchema} from './index'
import {type Figure,figurePose} from './pose'
import {type P,camera,frame,norm,dot,dist,clamp,distance2,lerp2,rad,Z} from './space'
import {fitConstruction} from './framing'

export const viewWeights={
 stance:{
   standard:[0,0,0,0],reach:[1,0,0,0],clear:[0,1,0,0],rhythm:[.4,.45,.15,0],length:[.1,.5,.4,.25]
 },contacts:{
   free:[0,0,0,0],hands:[.61,0,.21,0],distal:[.3,.3,.12,.12],protect:[.2,.2,.31,.25],pose:[.5,.2,.5,.12]
 },read:{
   neutral:[0,0],turn:[.11,0],face:[.46,.18],mask:[.23,.17],subtle:[.073,.069]
 },height:{
   level:[6],low:[-12,6],high:[6,24],all:[-12,6,24]
 }
} as const
export type ViewPolicy={ [K in keyof typeof viewWeights]:keyof typeof viewWeights[K] }
export const baselineView:ViewPolicy={stance:'standard',contacts:'free',read:'neutral',height:'level'}
// SkillOpt step 3. See examples/construction/training for frozen evidence and replay.
export const trainedView:ViewPolicy={stance:'standard',contacts:'protect',read:'turn',height:'low'}
export type Option={azimuth:number;elevation:number;features:number[]}
export function candidates(s:Figure):Option[]{
 const pose=figurePose(s),model=frame(s.at,s.rotate,s.scale)
 const joints=Object.fromEntries(Object.entries(pose.joints).map(([k,v])=>[k,model.point(v)]))
 const facing=norm(model.vector(pose.head.vector(Z)))
 const out:Option[]=[]
 const limbs=[['leftShoulder','leftElbow','leftWrist'],['rightShoulder','rightElbow','rightWrist'],['leftHip','leftKnee','leftAnkle'],['rightHip','rightKnee','rightAnkle']]
 for(const elevation of [6,-12,24])for(const turn of [30,-30,46,-46,62,-62,17,-17]){
   const azimuth=s.rotate[0]+turn,cam=camera({projection:'orthographic',span:2*s.scale,azimuth,elevation,target:s.at})
   const pos=(name:string)=>cam.plot(joints[name]!)
   const distance=(a:string,b:string)=>distance2(pos(a),pos(b))
   const foreshortening=(a:string,b:string)=>distance(a,b)*s.scale/dist(joints[a]!,joints[b]!)
   const ratio=limbs.map(([a,b,c])=>Math.min(foreshortening(a!,b!),foreshortening(b!,c!)))
   const sep=limbs.map(([,b,c],i)=>{
      const opp=limbs[i^1]!
      return clamp(Math.min(distance(b!,opp[1]!),distance(c!,opp[2]!))/.94)
   })
   const mean=(a:number[])=>a.reduce((x,y)=>x+y,0)/a.length
   function gap(q:P,a:P,b:P){
     const x=q[0]-a[0],y=q[1]-a[1],dx=b[0]-a[0],dy=b[1]-a[1]
     return distance2(q,lerp2(a,b,clamp((x*dx+y*dy)/(dx*dx+dy*dy||1))))
   }
   const clearance=(i:number)=>{
     const list=limbs[i]!,q=pos(list[2]!),other=limbs[i^1]!
     const torso=gap(q,pos('pelvis'),pos('notch'))
     const opposing=gap(q,pos(other[1]!),pos(other[2]!))
     const neck=distance2(q,pos('skull'))
     const nearShin=Math.min(gap(q,pos('leftHip'),pos('leftKnee')),gap(q,pos('rightHip'),pos('rightKnee')))
     return clamp(Math.min((torso-.42)/.57,(opposing-.16)/.65,(neck-.33)/.56,i<2?(nearShin-.1)/.52:1))
   }
   const hands=[clearance(0),clearance(1)],feet=[clearance(2),clearance(3)]
   const head=dot(facing,cam.toward)
   const angle=Math.acos(clamp(head,-1,1))/rad
   const features=[mean(ratio),mean(sep),Math.min(...ratio),Math.min(...sep),mean(hands),mean(feet),Math.min(...hands),Math.min(...feet),
      clamp(head),clamp(1-Math.abs(angle-32)/47)]
   out.push({azimuth,elevation,features})
 }
 return out
}
export function rankViews(options:Option[],policy:ViewPolicy=trainedView) {
 const weights=[...viewWeights.stance[policy.stance],...viewWeights.contacts[policy.contacts],...viewWeights.read[policy.read]]
 const elevations:readonly number[]=viewWeights.height[policy.height]
 return options.filter(o=>elevations.includes(o.elevation)).map(o=>({
   ...o,score:o.features.reduce((v,k,i)=>v+k*weights[i]!,0)
 })).sort((a,b)=>b.score-a.score)
}
export function stageConstruction(input:ConstructionPlan,policy:ViewPolicy=trainedView,id?:string) {
 const s=constructionSchema.parse(input).items.find(i=>i.type==='figure'&&(!id||i.id===id))
 if(s?.type!=='figure')throw Error('Choose a figure for oblique staging')
 if(s.mount)throw Error('Use the scene camera for a mounted figure')
 const ranked=rankViews(candidates(s),policy),{azimuth,elevation}=ranked[0]!
 const plan=fitConstruction({...input,camera:{...input.camera,azimuth,elevation}})
 return {plan,ranked,policy}
}
