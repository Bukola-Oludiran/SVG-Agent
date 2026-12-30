import {type V,type P,frame,X,Y,Z,dot,norm,clamp,camera,mix} from '../space'
import {forcePose,type ForceRequest,forceSpec} from './pose'
import {figureItem,type Side} from '../pose'
import type {z} from 'zod'
import {colors,pen,type Pass,plus,unit,diff,perp,gap,between} from './pen'
import {evenShape,type ShapeRule} from './shape'
import {forceRule} from './policy'
export type StudyActor=z.input<typeof figureItem>
export type StudyView={pass?:Pass;quality?:'standard'|'detailed';azimuth?:number;elevation?:number;shape?:ShapeRule|'even';weight?:number;
  material?:'canvas'|'soft'|'leather'; expression?:'watch'|'listen'|'ease'; face?:'oru'|'ama'|'neutral'; actionGuide?:boolean
  blink?:number;surprise?:number;smile?:number;glance?:P
  pip?:boolean|{phase?:number;open?:number;lift?:number;nod?:number;at?:V}}
export const width=660,height=880
/** All dimensions before final scale are in head units × 100. Keep
 * the camera fixed through the bench action. Side selects an actual
 * anatomical side. Work in a frame with paper +x toward the action. */
export function studyView(actor:StudyActor,job:ForceRequest,view:StudyView={}){
  const q=forceSpec.parse(job)
  const r=forcePose(actor,q)
  const {figure:s,space,pose,objects}=r
  const h=s.heads,side=q.side,far:Side=side==='left'?'right':'left'
  const mirror=side==='left'?-1:1
  const bench=s.bearing?.kind==='palm',seat=s.bearing?.kind==='seat'
  const profile=view.face??(/^oru(?:-|$)/.test(s.id)?'oru':/^ama(?:-|$)/.test(s.id)?'ama':'neutral'),ama=profile==='ama'
  const penWeight=clamp(view.weight??1,.55,1.85)
  const pass=view.pass??'ink',c=colors(pass,ama)
  const heading=clamp(view.azimuth??(bench?55:seat?48:36),12,84)
  const elevation=clamp(view.elevation??(bench?10:seat?8:6),-4,24)
  const azimuth=s.rotate[0]-heading*mirror
  // Reserve headroom for a full wing stroke even below eye level.
  // The same target applies before contact and after release. Framing
  // must not follow the hand or change when a study layer is hidden.
  const centerY=seat?-.88:bench?-.15+.33*clamp((24-elevation)/28):-.027
  const centerZ=bench?1.702:seat?.927:.096
  const cam=camera({azimuth,elevation,projection:'orthographic',span:2,distance:24*s.scale,
    target:frame(figureItem.parse(actor).at,s.rotate,s.scale).point([0,centerY,centerZ])})
  const origin:P=[width/2,height/2]
  const zoom=Math.min(111,722/h)*(seat?1.085:1)
  const screen=(pt:V):P=>{
    const [x,y]=cam.plot(pt)
    return [origin[0]+x*mirror*zoom/s.scale,origin[1]-y*zoom/s.scale]
  }
  const pt=(a:V)=>screen(space.point(a))
  const j=pose.joints
  const joint=(name:string)=>pt(j[name]!)
  const J=(key:Side,name:string)=>joint(key+name)
  const body=(t:number)=>pt(mix(j.pelvis!,pose.girdle.at,t))
  const along=(a:P,b:P)=>{
    const length=gap(a,b),axis=unit(diff(b,a)),across=perp(axis)
    const at=(t:number,offset=0)=>plus(between(a,b,t),across,offset)
    const xy=(x:number,y:number)=>plus(plus(a,axis,y),across,x)
    return {a,b,at,xy,length,axis,across}
  }
  const depth=(p:V)=>cam.depth(space.point(p))
  const headTurn=()=>{
    const {head}=pose
    const eye=norm(cam.toEye(space.point(head.at)))
    const U=norm(space.vector(head.vector(Y))),R=norm(space.vector(head.vector(X))),F=norm(space.vector(head.vector(Z)))
    const pitch=Math.asin(clamp(dot(U,eye),-1,1))
    const yaw=Math.atan2(-dot(R,eye),dot(F,eye))*mirror
    const up=unit(diff(pt(head.point(Y)),pt(head.at)))
    const roll=Math.atan2(up[0],-up[1])*180/Math.PI
    return {yaw,pitch,roll}
  }
  const shape=view.shape==='even'?evenShape:view.shape??forceRule
  const hand=bench?pt(s.bearing!.at):undefined
  const material=view.material??(ama?'soft':'canvas')
  const expression=view.expression??(q.beat==='listen'||q.beat==='push'?'listen':q.beat==='wait'||q.beat==='sit'?'ease':'watch')
  const load=q.beat==='lean'?(q.travel??1):q.beat==='push'?1-(q.travel??1):0
  return {s,q,r,j,c,cam,side,far,mirror,bench,seat,ama,profile,pen:pen(penWeight),view,pass,headTurn:headTurn(),
    objects,space,pose,along,J,joint,body,pt,screen,depth,zoom,load,material,expression,shape,hand,azimuth,elevation}
}
export type Study=ReturnType<typeof studyView>
