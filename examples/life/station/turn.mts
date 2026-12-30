/** Eleven weight shifts. Ten turning steps and a closing step.
 * The contact marks live on the floor. The camera is fixed. */
import {turn,Y,tau,dist,dot,rad} from '../../../src/construction/space.ts'
import {type Build} from '../../../src/construction/life/company.ts'
import {plant,stride} from '../../../src/construction/performance/feet.ts'
import {type Walk,type V,placement,block,cast,arc,loose,blink,cue,ease} from './company.mts'
export const length=180
const span=15
const begin=6
const mark=(side:number,yaw:number)=>{
  const [x,,z]=turn([side*.512,0,side*.073],Y,yaw)
  return plant(x,z,yaw+side*8)
}
export function footprints(){
  const walk:Walk={left:{start:mark(1,0),steps:[]},right:{start:mark(-1,0),steps:[]}}
  for(let i=0;i<11;i++){
    const f=begin+i*span
    const s=i%2?1:-1
    const side=s>0?'left':'right',to=mark(s,Math.min((i+.5)*36+36,360))
    walk[side].steps.push(stride(to,[f,f+2.85,f+12.23,f+14.92],i===10?.106:.243,i===10?5:12,7,s*.16))
  }
  return walk
}
const walk=footprints()
export function revolution(t:number,build?:Build){
  const phase=(t-begin)/span,theta=tau*phase*.5
  const yaw=(j:number)=>cue(j,[begin-1,0],[begin+span*1.5,54],[begin+span*8.5,306],[begin+span*10,360])
  const a=yaw(t),pace=ease(t,1,9)*(1-ease(t,158,172))
  const weight=Math.sin(theta)*pace
  const p=turn([weight*.279,.0,.021*Math.sin(theta*2)*pace],Y,a)
  const place=placement(p,a)
  const chest=(yaw(t+3.7)-a)*.91-weight*3.64
  const head:V=[yaw(t+10.1)-a+7.2*pace,-1.5+pace*(2.6+2.3*Math.sin(theta*.61)),1.6+weight*1.57]
  const body=block({who:'sena',build,t,place,walk,height:4.191-.091*pace+.082*weight*weight,
    pelvis:[0,1.7*pace,weight*2.4],ribs:[chest,.8+1.97*pace,weight*-4.4],head,
    phase:phase*pace,flutter:(.431+.27*Math.sin(theta-.791))*pace,air:.267*pace})
  const swing=Math.cos(theta+.264)*pace
  const actor=loose(body,arc(-8+10*swing,23-3*swing,.239,.132,8+3*weight,.37),
    arc(-9-11*swing,25+3*swing,.254,.114,4-7*weight,.32))
  const face={time:t,keys:[[1,'hush',.441,.035],[63,'question',.392,.063],[143,'smile',.666,.103],[178,'hush',.441,.035]] as import('./company.mts').FaceKey[],
    blink:blink(t,39,101,165),focus:turn([0,.125,8],Y,yaw(t+15)-a+12.057),drop:-3.48*pace+weight*3.211}
  face.focus[1]+=body.eye[1]
  const p1=cast(body,actor,face)
  const hips=place.vector(p1.actor.v.hip.x)
  const spin=Math.atan2(-hips[2],hips[0])/rad
  const strides=Object.values(body.marks.feet)
  const support=strides.filter(f=>f.ground!=='air').length
  const lean=dot(p1.actor.v.chest.y,Y)
  return {p:p1,yaw:a,spin,support,lean,slip:Math.max(body.marks.left.slip,body.marks.right.slip),
    spacing:dist(strides[0]!.ankle,strides[1]!.ankle)}
}
