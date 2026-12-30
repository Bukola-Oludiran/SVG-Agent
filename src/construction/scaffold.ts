/** Successive roughs in the final drawing's own camera. Guides stay
 * attached to the live joints. They never enter the visible surface set. */
import {forceFlow} from './force/flow'
import {box} from './ruler'
import type {Part,Pen} from './board'
import type {ConstructionPlan} from './index'
import {expandRecipe} from './recipe'
import {type InkRequest,inkPasses} from './ink-policy'
import {type Pose,type Figure,signOf,sides,balanceOf,convexHull} from './pose'
import {handFrame} from './volume-read'
import {type V,add,sub,mean,norm,cross,perpendicular,spline,sample,range,close,mix,lerp,dist,distance2,tau,X,Y,Z} from './space'
import {scaffolds,isHeadStage,isBodyStage} from './ink-policy'
export const drawingStages=[...scaffolds,'through','clean',...inkPasses] as const
export type DrawingStage=typeof drawingStages[number]
const names=['motion','axis','stick','cap','side','head','foot','hand','box','map','mark']
export function drawingStage(input:ConstructionPlan,stage:DrawingStage,ink:InkRequest={}):ConstructionPlan{
 const {spot,scaffold,guides,...plan}=expandRecipe(input)
 if(plan.sheet)throw Error('Select one view for the drawing stages.')
 if(!drawingStages.includes(stage))throw Error('Unknown drawing stage '+stage)
 if(stage==='clean')return {...plan,layers:['ink']}
 if(stage==='through')return {...plan,layers:['forms','landmarks','ink'],guides}
 if((inkPasses as readonly string[]).includes(stage))return {...plan,layers:['ink'],spot:{...spot,...ink,pass:stage as typeof inkPasses[number]}}
 if(isBodyStage(stage)){
    const actors=plan.items.filter(q=>q.type==='figure'||stage==='hand-map'&&q.type==='hand'||stage==='foot-map'&&q.type==='foot')
    if(!actors.length)throw Error('Place a figure'+(stage==='hand-map'?' or a hand':stage==='foot-map'?' or a foot':'')+' for '+stage+'.')
    const marks=['','left-arm-','right-arm-','left-arm-hand-','right-arm-hand-','left-leg-','right-leg-','left-leg-foot-','right-leg-foot-']
      .flatMap(prefix=>['rough-map','rough-mark','rough-axis'].map(name=>prefix+name))
    return {...plan,scaffold:stage as typeof scaffolds[number],layers:stage==='figure-map'?['forms']:['forms','ink'],
       guides:actors.map(a=>({item:a.id,marks}))}
 }
 const actors=plan.items.filter(q=>q.type==='figure'||(isHeadStage(stage)&&q.type==='head'))
 if(!actors.length)throw Error(isHeadStage(stage)?'Place a head or a figure for this study.':'Place a figure for the action and block studies.')
 if(isHeadStage(stage)){
   const cup=stage==='neck-map'||stage==='ear-map'||stage==='skull-map'||stage==='jaw-map'
   const volume=cup||stage==='feature-map'||stage==='dental-arch'||stage==='mouth-core'
   plan.items=plan.items.map(item=>{
      if(item.type==='head'&&volume){
        const planes=item.planes??{}
        return {...item,bust:stage==='neck-map'?true:item.bust,planes:cup?{...planes,earForm:'cup'}:planes}
      }
      if(item.type!=='figure')return item
      const face=item.face??{}
      const planes=face.planes??{}
      return {...item,finish:item.finish==='masses'?'figure':item.finish,face:volume?
        {...face,planes:cup?{...planes,earForm:'cup'}:planes}:face}
   })
 }
 const marks=names.flatMap(n=>['rough-'+n,'head-rough-'+n])
 return {...plan,scaffold:stage as typeof scaffolds[number],layers:isHeadStage(stage)&&stage!=='head-block'&&stage!=='feature-map'&&stage!=='mouth-core'?['forms','ink']:['forms'],
   guides:actors.map(q=>({item:q.id,marks}))}
}
function crossSection(p:Part,a:V,b:V,r1:number,r2:number,pen:Pen){
 const u=norm(sub(b,a)),eye=p.cam.toEye(p.world(mix(a,b)))
 const projected:V=[X,Y,Z].map(q=>p.vector(q).reduce((s,x,i)=>s+x*eye[i]!,0)) as V
 const inward=perpendicular(u,projected),across=norm(cross(u,inward))
 const vertex=(t:number,theta:number)=>{
   const r=lerp(r1,r2,t)
   return add(add(mix(a,b,t),across,r*Math.cos(theta)),inward,r*Math.sin(theta))
 }
 for(const t of [0,1]){
   p.guide('rough-cap',sample(14,f=>vertex(t,Math.PI*f)),'forms',pen,1.21)
   p.guide('rough-cap',sample(14,f=>vertex(t,Math.PI*(1+f))),'forms','ghost',.82)
 }
 for(const side of [0,Math.PI])p.guide('rough-side',[vertex(0,side),vertex(1,side)],'forms',pen,1.1)
}
export function blockFigure(p:Part,s:Figure,pose:Pose){
 const mode=p.board.options.scaffold
 if(!mode||isHeadStage(mode)||isBodyStage(mode)||!p.want('forms'))return
 const j=pose.joints,balance=balanceOf(pose,s.phase==='airborne'?'none':s.support,p.world)
 // If both feet are free, take the longer arc through the hip.
 const reach=(k:string)=>distance2(p.plot(j.crown!),p.plot(j[k+'Ankle']!))
 const leg=balance.active.length===1?balance.active[0]!:(reach('left')>reach('right')?'left':'right')
 const flow=s.rhythm||mode==='rhythm'?forceFlow(pose,s.rhythm?.path,s.rhythm?.leg):undefined
 const motion=flow?.through??spline([j.crown!,j.neck!,j.pelvis!,j[leg+'Ankle']!],10,false,.77)
 const ring=(y:number,w:number,r:number)=>close(range(38,i=>pose.head.point([w*Math.cos(tau*i/38),y,r*Math.sin(tau*i/38)])))
 const skull=convexHull(sample(23,t=>ring(.5*Math.cos(t*Math.PI),.385*Math.sin(t*Math.PI),.424*Math.sin(t*Math.PI))).flat().map(p.plot))
 p.page('rough-head',close(skull),{layer:'forms',pen:'bone',weight:1.34})
 p.guide('rough-head',ring(-.01,.365,.413),'forms','under',1.05)
 p.guide('rough-head',sample(24,t=>pose.head.point([0,Math.cos(t*Math.PI)*.5,Math.sin(t*Math.PI)*.4])),'forms','bone')
 if(mode==='rhythm'&&flow){
   p.line('rough-motion',flow.through,{layer:'forms',pen:'accent',weight:3.12,load:[.16,.92,1.18,.68,1.2,.7,.87,.04]})
   for(const k of sides){
     const swing=spline([j[k+'Shoulder']!,j[k+'Elbow']!,j[k+'Wrist']!],9)
     p.line('rough-axis',swing,{layer:'forms',pen:'bone',weight:1.57,load:[.26,1.08,.65,.978,.146]})
     p.guide('rough-foot',[j[k+'Heel']!,j[k+'Ball']!],'forms','bone',1.843)
   }
   for(const mass of [pose.girdle,pose.basin]){
     const w=mass===pose.basin?s.hips*.493:pose.ribSpan*.45
     const h=mass===pose.basin?.155:-pose.upperHeight*.36
     const across=sample(44,t=>mass.point([w*Math.sin(tau*t),h,w*.711*Math.cos(tau*t)]))
     p.guide('rough-map',across,'forms','under',1.04)
   }
 }else if(mode!=='depth')p.guide('rough-motion',motion,'forms','accent',mode==='sweep'?3.1:1.92)
 if(flow&&mode!=='depth'){
   if(flow.branch.length)p.guide('rough-motion',flow.branch,'forms',flow.loading?'accent':'muscle',flow.loading?2.31:1.4)
   p.guide('rough-motion',flow.secondary,'forms','bone',1.33)
   for(const a of [flow.turns[2]!,flow.turns[3]!])p.dot('rough-mark',p.plot(a),'forms','accent',.01)
 }
 p.measure('sweep',{to:flow?.destination??leg+'Ankle',points:motion.map(p.world)})
 for(const key of ['Shoulder','Hip']){
   const a=j['left'+key]!,b=j['right'+key]!
   p.guide('rough-axis',[a,b],'forms',mode==='sweep'?'bone':'muscle',1.37)
 }
 if(mode==='sweep'||mode==='rhythm')return
 if(mode!=='stick'){
   box(p,pose.chest.point,pose.ribSpan*.391,.34*pose.upperHeight,.427*s.build*pose.measures.chestDepth)
   box(p,pose.basin.point,s.hips*.47,.365,.378*s.build)
   p.guide('rough-side',spline([j.neck!,j.notch!,j.sternum!,j.navel!,j.pubis!]),'forms','bone',1.18)
 }
 const segments=sides.flatMap(k=>[
   ['Shoulder','Elbow',.215,.14],['Elbow','Wrist',.166,.095],
   ['Hip','Knee',.326,.192],['Knee','Ankle',.198,.116],
 ].map(([start,end,thick,thin])=>{
   const a=j[k+start]!,b=j[k+end]!,u=p.world(a),v=p.world(b)
   const m=mix(u,v),side=add(m,p.cam.right,dist(u,v))
   const ratio=distance2(p.plot(a),p.plot(b))/Math.max(1e-9,distance2(p.cam.plot(m),p.cam.plot(side)))
   return {start:k+start,end:k+end,a,b,r1:Number(thick)*s.build,r2:Number(thin)*s.build,ratio,length:dist(u,v),depth:p.cam.depth(v)-p.cam.depth(u)}
 }))
 const shortest=Math.min(...segments.map(q=>q.ratio))
 p.measure('depth-study',segments.map(({start,end,length,depth,ratio})=>({start,end,length,depth,ratio})))
 for(const q of segments){
    const strong=mode==='depth'&&q.ratio<Math.max(.62,shortest+.001)
    const pen=strong?'accent':'bone'
    p.guide('rough-stick',[q.a,q.b],'forms',pen,mode==='stick'?1.64:.75)
    if(mode==='stick'){
       for(const t of [q.a,q.b])p.dot('rough-mark',p.plot(t),'forms','accent',.008)
    }else{
       crossSection(p,q.a,q.b,q.r1,q.r2,pen)
       if(strong){
         const close=q.depth>0?q.a:q.b
         p.dot('rough-mark',p.plot(close),'forms','accent',.0096)
       }
    }
 }
 for(const side of sides){
   const palm=handFrame(s,pose,side),turn=signOf(side)
   const foot=mean([j[side+'Outer']!,j[side+'Ball']!])
   const heel=j[side+'Heel']!,toe=j[side+'Foot']!,ankle=j[side+'Ankle']!
   const end=side==='left'?s.leftArm:s.rightArm
   const curl=end.hand.grasp||end.hand.bends[1]!.reduce((sum,x)=>sum+x,0)>118
   const h:V[]=[[-.09,0,0],[-.194,.45,0],[-.109,curl?.65:.965,curl?.13:.02],[.174,.59,0],[.27,.385,.12],[.11,0,0]]
   p.guide('rough-hand',close(h.map(([x,y,z])=>palm.point([x*turn,y,z]))),'forms','bone',1.18)
   p.guide('rough-foot',close([ankle,heel,foot,toe,mix(ankle,foot,.48)]),'forms','bone',1.18)
   if(mode!=='stick'){
     p.guide('rough-foot',close([heel,j[side+'Outer']!,toe,j[side+'Ball']!]),'forms','under')
     p.guide('rough-hand',[palm.point([-.19,.43,0]),palm.point([.18,.49,0])],'forms','under')
   }
 }
}
