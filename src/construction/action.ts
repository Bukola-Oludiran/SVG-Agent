/** An optional second pass over a posed figure. Work in the original camera.
 * Physical lengths and IK goals stay authored. A draft is a complete pose, never
 * a shear of projected points. A rough uses the skeleton and projected envelopes.
 */
import { readVolumes,handFrame } from './volume-read'
import { z } from 'zod'
import { constructionSchema,prepareDrawing, type ConstructionPlan } from './index'
import { expandRecipe } from './recipe'
import { figureItem,figurePose, balanceOf, sides, signOf,type Figure,type Side,type Pose } from './pose'
import { frame, add, sub, rotate, mix, dot, norm, Z, Y, camera, rad, clamp, lerp, lerp2, distance2,
    type Camera, type P, type V, dist } from './space'

export const verbs=['drive','recoil','brace'] as const
export const actionRequest=z.object({
  intent:z.enum(verbs),
  actor:z.string().regex(/^[a-z][a-z0-9-]{0,31}$/).optional(),
  lead:z.enum(['left','right']).optional(),
  strength:z.number().finite().min(0).max(1).default(1),
  carryWrist:z.enum(['left','right','both']).optional(),
  take:z.string().regex(/^[a-z][a-z0-9-]{0,29}$/).optional(),
}).strict()
export type ActionRequest=z.input<typeof actionRequest>
export type Verb=ActionRequest['intent']
type Exercise=z.output<typeof actionRequest>&{lead:Side}
export const actionWeights={
  swing:{authored:[0,0],lean:[.62,0],target:[.09,.68],emphasis:[.21,.84],restrained:[0,.34]},
  separation:{ignore:[0,0,0],width:[.29,0,.1],gaps:[.06,.45,.19],worst:[0,.28,.54],hands:[0,.85,.39]},
  rhythm:{ignore:[0,0],head:[.28,0],flow:[.15,.28],sweep:[.06,.52],clear:[.34,.12]},
  front:{ignore:[0,0],face:[.31,0],look:[.65,.12],turn:[.17,.28],accents:[.12,.53]},
} as const
export type ActionPolicy={ [K in keyof typeof actionWeights]:keyof typeof actionWeights[K] }
export const firstAction:ActionPolicy={swing:'lean',separation:'width',rhythm:'ignore',front:'ignore'}
// SkillOpt choices are constants. Keep the trainer out of browser workers.
export const trainedAction:ActionPolicy={swing:'lean',separation:'gaps',rhythm:'ignore',front:'face'}
export type Rough={id:string;pose:Figure;features:number[];read:ReturnType<typeof studyGesture>}
export type GestureOption=Pick<Rough,'id'|'features'>
export function rankActions<T extends GestureOption>(roughs:readonly T[],policy:ActionPolicy=trainedAction){
 const weights=[...actionWeights.swing[policy.swing],...actionWeights.separation[policy.separation],
   ...actionWeights.rhythm[policy.rhythm],...actionWeights.front[policy.front]]
 return roughs.map(k=>({...k,score:k.features.reduce((sum,v,j)=>sum+v*weights[j]!,0)}))
   .sort((a,b)=>b.score-a.score)
}
const focus=(s:Figure,lead?:Side):Side=>lead??(figurePose(s).joints.leftWrist![2]>figurePose(s).joints.rightWrist![2]?'left':'right')
function pointLine(p:P,a:P,b:P){
 const [dx,dy]=[b[0]-a[0],b[1]-a[1]]
 return distance2(p,lerp2(a,b,clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy||1))))
}
/** Coordinates are measured against the projected local vertical. A camera
 * roll alone cannot sell the action. Read the apparent segment length and
 * the depth of each end separately. */
export function studyGesture(figure:Figure,cam:Camera){
 const model=frame(figure.at,figure.rotate,figure.scale), pose=figurePose(figure)
 const w=(n:string)=>model.point(pose.joints[n]!)
 const page=(n:string)=>cam.plot(w(n))
 const d=(a:string,b:string)=>distance2(page(a),page(b))
 const unit=distance2(cam.plot(model.at),cam.plot(add(model.at,cam.right,model.scale)))||1e-6
 const pelvis=page('pelvis'),head=page('skull')
 const vertical=cam.plot(model.point(Y)),front=cam.plot(model.point(Z))
 const length=Math.max(1e-8,d('pelvis','skull'))
 const [dx,dy]=[vertical[0]-pelvis[0],vertical[1]-pelvis[1]]
 const [ux,uy]=[head[0]-pelvis[0],head[1]-pelvis[1]]
 const signed=(x:number,y:number)=>dy*x-dx*y
 const forward=signed(front[0]-pelvis[0],front[1]-pelvis[1])
 const angle=Math.atan2(signed(ux,uy)*Math.sign(forward||1),dx*ux+dy*uy)/rad
 const facing=dot(norm(model.vector(pose.head.vector(Z))),norm(cam.toEye(w('skull'))))
 const gap=(k:Side,extreme:'Wrist'|'Ankle')=>{
  const q=page(k+extreme),other=k==='left'?'right':'left',upper=extreme==='Wrist'
  const to=(i:string,j:string)=>pointLine(q,page(i),page(j))/unit
  const leg=(s:Side)=>to(s+'Hip',s+'Knee')
  return clamp(Math.min(to('pelvis','neck')-.45,distance2(q,head)/unit-.46,
    to(other+(upper?'Elbow':'Knee'),other+extreme)-.16,
    upper?Math.min(leg('left'),leg('right'))-.18:1)/.69)
 }
 const hands=sides.map(k=>gap(k,'Wrist')),feet=sides.map(k=>gap(k,'Ankle'))
 const segments=sides.flatMap(k=>[['Shoulder','Elbow'],['Elbow','Wrist'],['Hip','Knee'],['Knee','Ankle']].map(([a,b])=>{
    const start=k+a,end=k+b,u=w(start),v=w(end),mid=mix(u,v)
    const depth=cam.depth(v)-cam.depth(u)
    const atDepth=distance2(cam.plot(mid),cam.plot(add(mid,cam.right,dist(u,v))))
    return {start,end,world:dist(u,v),depth,ratio:d(start,end)/Math.max(1e-8,atDepth),page:d(start,end)}
 }))
 const crease=pointLine(page('neck'),pelvis,head)/unit
 const sky=cam.view.projection==='orthographic'?1:cam.depth(w('pelvis'))/Math.max(.01,cam.depth(w('skull')))
 return {angle,spread:d('leftAnkle','rightAnkle')/length,hands,feet,crease,facing,sky,
    shoulderGap:d('leftShoulder','rightShoulder')/unit,
    armSpan:d('leftWrist','rightWrist')/unit,
    kneeSpan:d('leftKnee','rightKnee')/unit,
    short:Math.min(...segments.map(p=>p.ratio)),segments,
    head, pelvis,axis:page('neck'),projectedForward:Math.abs(forward)/(Math.hypot(dx,dy)*unit||1e-6)}
}
const mean=(xs:number[])=>xs.reduce((s,x)=>s+x,0)/xs.length
function features(r:ReturnType<typeof studyGesture>,intent:Verb,strength:number){
 const {hands,feet,crease,facing,shoulderGap,armSpan,kneeSpan,short}=r
 const angle=intent==='recoil'?-r.angle:r.angle
 const tilt=intent==='brace'?r.spread/2:angle/88
 const aim=intent==='brace'?.82:intent==='drive'?.65:.79
 const target=clamp(1-Math.abs(tilt-(.16+(aim-.16)*strength))/.54)
 return [clamp(tilt),target,clamp(armSpan/5)*.5+clamp(kneeSpan/3.3)*.5,
    mean([...hands,...feet]),Math.min(...hands,...feet),
    clamp(1-crease/.58),clamp(.55*(shoulderGap/1.58)+.45*clamp(kneeSpan/2.45)),
    clamp((facing+.03)/.79),clamp(short/.5)]
}
const sketches=[
  ['follow',0,0,0],['open',1,1,0],['turn',1,-1,1],['cross',.4,1,1],
] as const
const locks=(s:Figure)=>s.leftArm.reach||s.rightArm.reach||s.leftLeg.plant||s.rightLeg.plant||s.leftLeg.reach||s.rightLeg.reach

/** Lower the pelvis instead of stretching the thighs to widen the base.
 * Preserve the world height of each foot. An explicit target wins. */
function widen(base:Figure,next:Figure,p:Pose,weight:number,fan:number){
 if(locks(base)||Math.abs(base.rotate[1])+Math.abs(base.rotate[2])>1e-7||base.phase==='airborne')return
 const length=base.heads/2-.255*base.footSize
 const proposed=sides.map(k=>{
    const a=p.limbs[k].leg,dir=signOf(k)
    const desired=Math.max(a.tip[0]*dir,base.heads*(.282+weight*.049+fan*.054))
    const x=lerp(a.tip[0],desired*dir,weight)
    const z=a.tip[2]+weight*fan*dir*.33
    const h=Math.hypot(a.root[0]-x,a.root[2]-z)
    const lower=Math.max(0,a.root[1]-a.tip[1]-Math.sqrt(Math.max(.02,(length*.985)**2-h*h)))
    return {a,x,z,lower,k}
 })
 const lower=Math.max(...proposed.map(s=>s.lower))+.1*weight
 next.at=add(base.at,Y,-lower*base.scale)
 for(const {a,x,z,k} of proposed){
   const leg=next[k==='left'?'leftLeg':'rightLeg']
   leg.reach={target:[x,a.tip[1]+lower,z],pole:add(a.joint,[signOf(k)*.23,0,1.4])}
 }
}
function propose(base:Figure,pose:Pose,opt:Exercise,force:number,
  [_,open,fan,turn]:typeof sketches[number]){
 const p=structuredClone(base)
 const lead=signOf(opt.lead),t=opt.strength*force
 const braced=opt.intent==='brace',back=opt.intent==='recoil'
 const yaw=(turn? -1:1)*lead*t
 const goal=braced?13:back?-58:68
 const drive=goal>0?Math.max(0,goal-base.forward):Math.min(0,goal-base.forward)
 const delta=t*drive
 p.forward+=delta
 p.lean=clamp(p.lean+yaw*(braced?-11:6)*open,-56,56)
 p.ribTilt=clamp(base.ribTilt-lead*t*(fan>0?9:-5),-38,38)
 p.twist=clamp(base.twist+yaw*(braced?19:14),-165,165)
 // Half the counterturn stays in the neck. Retain the gaze direction as a separate channel.
 p.head=[base.head[0]-yaw*11,clamp(base.head[1]-delta*(back?.26:.8),-66,57),base.head[2]-lead*t*fan*4]
 if(braced)widen(base,p,pose,t,fan)
 const support=base.phase==='airborne'?[]:balanceOf(pose,base.support).active
 for(const k of sides){
    const sign=signOf(k),front=sign===lead
    const arm=p[k==='left'?'leftArm':'rightArm']
    const leg=p[k==='left'?'leftLeg':'rightLeg']
    if(!arm.reach&&!arm.raise){
       const punch=back? (front? -27:14) : (front?16:-21)
       const swing=braced?0:delta*(back?.62:.87)
       arm.swing=clamp(arm.swing+swing+t*open*punch,-175,175)
       arm.spread=clamp(arm.spread+t*open*(front?9:23)+t*fan*(front?6:-4),-168,168)
       arm.bend=clamp(arm.bend+t*open*(front&&arm.bend>43?11:-13),1,151)
       arm.swivel=clamp(arm.swivel+t*(fan*17-turn*12),-178,178)
    }
    if(braced||support.includes(k)||leg.plant||leg.reach)continue
    const move=back?(front?-19:16):(front?-29:36)
    leg.swing=clamp(leg.swing+t*move*(.46+.54*open),-104,131)
    leg.stance=clamp(leg.stance+t*(7+fan*8+turn*(front?4:-4)),-43,69)
    leg.bend=clamp(leg.bend+t*(back?34:front?-14+turn*27:24+fan*8),3,151)
    leg.foot=add(leg.foot,[0,t*(front?14:-9),0])
 }
 if(opt.carryWrist){
    // Reposition a gesture target relative to its shoulder, never scale the arm.
    const roots=figurePose(p)
    for(const k of sides){
       const arm=p[k==='left'?'leftArm':'rightArm']
       if(!arm.reach||arm.hand.touch||arm.hand.grasp||!(opt.carryWrist==='both'||k===opt.carryWrist))continue
       const root=pose.limbs[k].arm.root,next=roots.limbs[k].arm.root
       const base=(q:V)=>add(next,rotate(sub(q,root),[yaw*6,t*fan*6,t*open*signOf(k)*9]))
       arm.reach={target:base(arm.reach.target),pole:base(arm.reach.pole)}
    }
 }
 return p
}
function miss(pose:Pose,k:Side){return [pose.limbs[k].arm.residual,pose.limbs[k].leg.residual]}
export function poseRoughs(actor:Figure,cam:Camera,request:ActionRequest){
 const parsed=actionRequest.parse(request)
 if(actor.mount)throw Error('Choose an independent figure for the action study.')
 if(parsed.actor&&parsed.actor!==actor.id)throw Error('The action study needs the selected figure.')
 const opt={...parsed,lead:focus(actor,parsed.lead)}
 const pose=figurePose(actor),ref=studyGesture(actor,cam)
 const roughs:Rough[]=[]
 const skipped:{id:string;why:string}[]=[]
 const model=frame(actor.at,actor.rotate,actor.scale)
 const refBalance=balanceOf(pose,actor.phase==='airborne'?'none':actor.support,model.point)
 function addRough(s:Figure,id:string){
   const p=figurePose(s),m=frame(s.at,s.rotate,s.scale)
   const why=(why:string)=>skipped.push({id,why})
   if(id!=='original'){
     if(sides.some(k=>miss(p,k).some((v,i)=>v>Math.max(1e-5,miss(pose,k)[i]!+1e-7))))return why('reach')
     if(sides.some(k=>{
       const hand=s[k==='left'?'leftArm':'rightArm'].hand
       if(!hand.touch&&!hand.grasp)return false
       const prev=handFrame(actor,pose,k),now=handFrame(s,p,k)
       return [Y,Z,[0,0,0] as V].some(q=>dist(model.point(prev.point(q)),m.point(now.point(q)))>.0001)
     }))return why('touch')
     if(s.phase!=='airborne'){
       const stance=balanceOf(p,s.support,m.point)
       if(stance.floor<refBalance.floor-.004*s.scale)return why('floor')
       if(s.phase==='held'&&refBalance.state==='within'&&stance.state==='outside')return why('support')
     }
     if(!cam.ortho&&Object.values(p.joints).some(j=>cam.depth(m.point(j))<.03))return why('camera')
   }
   const read=id==='original'?ref:studyGesture(s,cam)
   roughs.push({id,pose:s,read,features:features(read,opt.intent,opt.strength)})
 }
 addRough(actor,'original')
 if(opt.strength>0){
    for(const [word,fraction] of [['light',.34],['full',.72],['extreme',1]] as const)
      for(const draft of sketches)addRough(propose(actor,pose,opt,fraction,draft),word+'-'+draft[0])
 }
 return {roughs,skipped,request:opt}
}
/** The first nine features and the initial policy repeat the original
 * skeleton-only trial exactly. Additional checks can be adopted one at a time.
 * Do not import raster masks or full art into the runtime selector. */
export const volumeWeights={
 ...actionWeights,
 mass:{
   skip:[0,0,0,0],whole:[.31,.26,.11,.09],weakest:[.15,.46,.08,.09],
   body:[.24,.11,.32,.21],hands:[.52,.45,.07,.06],light:[.14,.14,.05,.05]},
 edge:{
   skip:[0,0],window:[.24,.04],tight:[.09,.17],airy:[.41,.11],touch:[.14,0]},
 accent:{
   skip:[0,0],crown:[.53,0],center:[0,.48],strong:[.35,.31],suggest:[.22,.13]},
} as const
export type VolumePolicy={ [K in keyof typeof volumeWeights]:keyof typeof volumeWeights[K] }
export const firstVolume:VolumePolicy={...firstAction,mass:'skip',edge:'skip',accent:'skip'}
export const actionPolicy:VolumePolicy={...firstVolume,swing:'emphasis',mass:'weakest',edge:'airy'}
export function volumeCandidates(roughs:Rough[],cam:Camera,intent:Verb,strength=1){
 return roughs.map(o=>{
   const {visible:v,free}=readVolumes(o.pose,cam)
   const {angle,spread}=o.read
   const reach=intent==='brace'?spread/1.73:angle/(intent==='recoil'?-82:61)
   const error=Math.abs(reach-(.22+.78*strength))
   const ends=v.slice(0,4),gaps=free.slice(0,4)
   return {...o,visibility:ends,open:gaps,features:[...o.features,
     mean(ends),Math.min(...ends),mean(v.slice(4,8)),v[8]!,
     mean(gaps),Math.min(...gaps),
     clamp(1-error*error*1.57),clamp(1-error)]}
 })
}
export function rankVolumes<T extends GestureOption>(roughs:readonly T[],policy:VolumePolicy=actionPolicy){
 const weights=(Object.keys(volumeWeights) as (keyof VolumePolicy)[]).flatMap(k=>{
   const table:Record<string,readonly number[]>=volumeWeights[k]
   return table[policy[k]]!
 })
 return roughs.map(k=>{
   if(k.features.length!==weights.length)throw Error('Use volumeCandidates before ranking projected shapes.')
   return {...k,score:k.features.reduce((sum,v,i)=>sum+v*weights[i]!,0)}
 }).sort((a,b)=>b.score-a.score)
}
export function studyAction(input:ConstructionPlan,request:ActionRequest,policy:VolumePolicy=actionPolicy){
 const plan=expandRecipe(input),data=constructionSchema.parse(plan)
 if(data.sheet)throw Error('Use one view to study the action.')
 const selected=data.items.filter(q=>q.type==='figure'&&(!request.actor||q.id===request.actor))
 const f=selected[0]
 if(selected.length!==1||!f||f.type!=='figure')throw Error('Select one figure with its actor ID.')
 const cam=camera(data.camera)
 const {roughs,skipped,request:resolved}=poseRoughs(f,cam,request)
 const ranked=rankVolumes(volumeCandidates(roughs,cam,request.intent,resolved.strength),policy)
 // Constraint checks may refer to mounted objects or other actors. They
 // cannot be inferred from the skeleton. Expand only candidates in contention.
 const candidate=(r:Rough):ConstructionPlan=>r.id==='original'?plan:
       {...plan,items:plan.items.map(q=>q.id===f.id?figureItem.parse(r.pose):q)}
 const check=(input:ConstructionPlan)=>{
    const report=prepareDrawing(data.gaps?.length?{...input,layers:['ink']}:input).board.report
    return [...report.checks,...(report.gaps??[]).map(g=>({id:'gap/'+g.id,within:g.within}))]
 }
 const locked=new Set(data.checks.length||data.gaps?.length?check(plan).filter(c=>c.within===true).map(c=>c.id):[])
 const win=ranked.find(r=>{
    if(request.take&&r.id!==request.take)return false
    if(!locked.size||r.id==='original')return true
    const failed=check(candidate(r)).filter(c=>locked.has(c.id)&&c.within!==true)
    if(!failed.length)return true
    skipped.push({id:r.id,why:'check '+failed.map(c=>c.id).join(', ')})
    return false
 })
 if(!win)throw Error('The requested take is unavailable. Check the reach, support and measurement constraints.')
 const chosen=candidate(win)
 return {plan:chosen,selected:win.id,score:win.score,policy,request:resolved,skipped,
    before:roughs[0]!.read,after:win.read,
    alternatives:ranked.filter(r=>!skipped.some(s=>s.id===r.id)).map(({id,score,read,visibility,open})=>({id,score,visibility,open,angle:read.angle,spread:read.spread,short:read.short}))}
}
