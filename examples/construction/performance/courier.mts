/** The same two originals in five encounters. All poses and volumes
 * precede the camera choice. The attachment hierarchy keeps both eyes
 * trained on the bird across every camera move. */
import {example,type ConstructionPlan} from '../../../src/construction'
import {performBeat} from '../../../src/construction/flight'
import {faceBeat} from '../../../src/construction/acting'
import {advancingPose} from '../../../src/construction/advance'
import {figureItem,type Figure,type Side} from '../../../src/construction/pose'
import {figureEnvelope,sidePoint} from '../../../src/construction/apparent'
import {add,norm,sub,dist,frame,dot,X,Y,Z,clamp,type V} from '../../../src/construction/space'
export const scenes=['signal','bound','rush','fall','catch'] as const
export type Moment=typeof scenes[number]
export function messenger(p:V,r:V,k:number){
 const items=structuredClone(example('pip').plan.items)
 const item=items[0]!
 if(item.type!=='loft')throw Error('Missing bird')
 Object.assign(item,{at:p,scale:k,rotate:r})
 return items
}
export function story(model:Figure,moment:Moment,lead:Side='left',factor=1,high=0):ConstructionPlan{
 const d=lead==='left'?1:-1
 const s=moment==='catch'?advancingPose(model,{focus:'palm',lead,force:.69}):
   performBeat(model,{beat:moment==='signal'?'point':moment==='rush'?'sprint':moment==='fall'?'recoil':'bound',lead,strength:.913})
 const look={signal:'question',bound:'smile',rush:'anger',fall:'alarm',catch:'worry'} as const
 Object.assign(s.face,faceBeat({emotion:look[moment],strength:.928,lead}))
 const e=figureEnvelope(s),hand=sidePoint(e,lead,false)
 const unit=s.scale
 const forward=norm(sub(hand,e.eye))
 const size=({signal:1.017,bound:1.056,rush:.947,fall:.994,catch:1.116}[moment])*factor*unit
 const local=(v:V)=>e.m.vector(v)
 const q=moment==='signal'?add(add(hand,forward,1.894*size),local([-.33*d,.408+high,.962])):
   moment==='bound'?add(add(hand,forward,1.57*size),local([1.139*d,1.147+high,.255])):
   moment==='catch'?add(hand,local([d*1.407,.975+high,1.756])):
   moment==='fall'?add(e.eye,local([d*1.739,1.511+high,2.281])):
   add(e.eye,local([d*1.84,.747+high,2.573]))
 const turn=Math.atan2(e.eye[2]-q[2],q[0]-e.eye[0])*180/Math.PI
 const r:V=[turn,moment==='rush'?14:-11,d*({signal:3,bound:13,rush:-8,fall:24,catch:16}[moment])]
 const p=messenger(q,r,size)
 const goal=frame(q,r,size).point([-.508,.259,0])
 // Fit the head before convergence. Leave the residual to the two globes.
 for(let i=0;i<8;i++){
    const info=figureEnvelope(s)
    const eye=info.eye
    const axis=(v:V)=>norm(info.m.vector(info.p.head.vector(v)))
    const dir=norm(sub(goal,eye))
    const horiz=Math.atan2(dot(dir,axis(X)),dot(dir,axis(Z)))*180/Math.PI
    const vert=Math.atan2(dot(dir,axis(Y)),dot(dir,axis(Z)))*180/Math.PI
    s.head=[clamp(s.head[0]+.586*horiz,-77,77),clamp(s.head[1]-.579*vert,-69,62),s.head[2]]
    if(Math.hypot(horiz,vert)<9)break
 }
 s.face.lookAt={pin:'pip/origin',offset:[-.508,.259,0]}
 s.story='Oru tracks Pip as he delivers the clock key.'
 const actor=figureItem.parse(s)
 return {items:[...p,actor],camera:{azimuth:0,elevation:0,projection:'orthographic',span:dist(goal,e.core)*2+3},
   weight:.729,size:2400,layers:['ink'],paper:'#ffffff',ink:'#191724',
   spot:{pass:'contour',features:'portrait',line:'brush'}}
}
