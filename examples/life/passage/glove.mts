/** Pick up exactly on the last action of On the Sixth Stroke. Keep both
 * soles on the open glove until takeoff. Once they leave it, the bird
 * has its own trajectory and Oru can pull the hand back freely. */
import {type V,add,dot,mix,cross,turn,norm,sub} from '../../../src/construction/space.ts'
import {camera} from '../../../src/construction/life/model.ts'
import {axes,spin,change,apply} from '../../../src/construction/handoff/geometry.ts'
import {connectArm} from '../../../src/construction/handoff/reach.ts'
import {windSupport} from '../../../src/construction/winding/grip.ts'
import {wield} from '../../../src/construction/winding/reach.ts'
import {spreadHand} from '../../../src/construction/winding/brace.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {openArms,seats} from '../../../src/construction/response/support.ts'
import {stand} from '../../../src/construction/response/stage.ts'
import type {FaceKey} from '../../../src/construction/response/acting.ts'
import {shot} from '../poses.mts'
import {pt} from '../wind/ink.mts'
import {act as previous,type Action,type Frame} from '../answer/score.mts'
import {receive,type View} from '../answer/oru.mts'
import {beat,blink,lift,type Lens} from './timeline.mts'
import {spring} from './flight.mts'

export function windowFrame(t:number,l:Lens):Frame{
  const [azimuth,elevation,cx,cy,,width]=l
  const view=camera(azimuth,elevation),scale=19.2/width
  const px=960-100*cx*scale,py=540+100*cy*scale
  const transform='translate('+pt(px,py)+') scale('+scale.toFixed(8)+')'
  const screen=(p:V):[number,number]=>[px+dot(view.x,p)*100*scale,py-dot(view.y,p)*100*scale]
  return {t:599+t,id:'six',azimuth,elevation,cx,cy,view,transform,screen,scale,px,py,width,floor:cy-width*.28125-.174}
}
function hand(t:number,src:Action){
  const k=beat(t),base=receive(600).palm
  const weight=1-ease(t,lift-1,lift+.93)
  const delta:V=[k([1,0],[13,-.031],[22,-.089],[29,.015],[36,-.065],[44,-.195],[56,-.507],[70,-1.08]),
    k([1,0],[13,.072],[22,-.114],[28,.179],[37,.047],[48,-.046],[56,-.417],[70,-1.107]),
    k([1,0],[13,.012],[24,.106],[32,.025],[43,.038],[55,-.038],[70,.183])]
  const wrist=add(base.wrist,delta)
  const curl=k([1,0],[9,.072],[22,.035],[29,0],[40,.13],[50,.38],[60,.528],[70,.675])
  const fingers=spreadHand(base,receive(215).palm,curl)
  const yaw=k([1,-2],[20,2],[31,-3],[40,7],[54,29],[70,71])
  const tilt=k([1,5],[14,8],[22,2],[29,14],[46,4],[56,18],[70,33])
  const bank=k([1,4],[26,7],[35,-3],[58,-56],[70,-74])
  const palm={...fingers,wrist,basis:axes(yaw,tilt,bank),tension:.22+.17*weight+.312*curl}
  const left=src.o.grip.left.hand.spec
  const off={...left,wrist:add(left.wrist,[k([1,0],[42,-.018],[70,-.389]),k([1,0],[29,.084],[52,.068],[70,.515]),k([1,0],[40,.073],[70,.749])])}
  const grip=openArms('oru',palm,off,weight)
  return {grip,pads:seats(grip),weight}
}
const bright:FaceKey[]=[[1,'smile',.861,.08],[11,'smile',.74,.136],[19,'question',.682,.054],[29,'alarm',.76,.398],
  [41,'hush',.65,.335],[54,'wry',.426,.024],[61,'smile',.832,.339],[70,'smile',.858,.176]]
const steady:FaceKey[]=[[1,'smile',.751,.124],[17,'smile',.755,.211],[24,'question',.636,.11],
  [34,'hush',.883,.31],[42,'alarm',.771,.388],[54,'question',.78,.102],[64,'smile',.78,.28],[70,'smile',.822,.394]]
export function release(t:number,frame:Frame,view:View):Action{
  const base=previous(600,{quality:view.quality,pass:view.pass})
  if(t===1)return base
  const k=beat(t)
  const {grip,pads,weight}=hand(t,base)
  const root=add(base.o.stance.root,[k([1,0],[19,.049],[38,-.024],[57,-.149],[70,-.213]),
    k([1,0],[19,-.053],[31,.012],[51,-.084],[62,-.243],[70,-.127]),k([1,0],[32,.044],[56,.033],[70,.184])])
  const pelvis:V=[k([1,43],[23,46],[44,38],[61,31],[70,19]),k([1,1],[38,1],[70,5]),0]
  const ribs:V=[k([1,4],[19,8],[29,1],[41,3],[56,-9],[70,-23]),k([1,2],[19,4],[33,-2],[53,1],[70,13]),k([1,1],[26,3],[39,-2],[67,5])]
  const head:V=[k([1,42],[14,43],[24,49],[40,28],[50,19],[56,24],[65,-16],[70,-37]),
    k([1,3],[12,1],[21,8],[30,-9],[39,-17],[53,2],[61,3],[70,0]),k([1,-5],[19,-4],[35,7],[54,2],[65,-7],[70,-3])]
  const stance=stand(shot('oru',22,0,{...view,stroke:.886,scarf:'none',seat:'none',prop:'none'}),
    {root,pelvis,ribs,feet:base.o.stance.feet,spread:4},head)
  // Let the wrist follow the elbow on the backswing. Preserve the
  // shoulder and elbow solution and keep the palm rigid under load.
  const pose=wield(stance.job,grip)
  const o=(()=>{
    const common={stance,t,yieldBy:0,weight}
    if(t<=lift||pose.right.report.wristAngle<24)return {...pose,...common,pads}
    const {b,c}=pose.right.chain
    const hand=grip.right.hand.spec
    const axis=norm(cross(hand.basis.y,sub(c,b)))
    const d=pose.right.report.wristAngle-24
    const basis=change(hand.basis,v=>turn(v,axis,d*ease(d,0,21)*.829*ease(t,lift,51)))
    const limbs=openArms('oru',{...hand,basis},grip.left.hand.spec)
    const right=connectArm(pose.left.job,limbs.right,b)
    const {job,v}=right
    return {left:{...pose.left,job,v},right,job,v,grip:limbs,...common,pads:seats(limbs)}
  })()
  const p=base.a,aroot=add(p.stance.root,[k([1,0],[32,-.048],[49,.092],[70,-.131]),
    k([1,0],[15,.013],[24,-.05],[32,.072],[53,-.041],[70,-.231]),k([1,0],[35,-.04],[70,.25])])
  const ap:V=[k([1,-15],[37,-18],[60,-26],[70,-30]),k([1,1],[41,2],[67,5]),k([1,-1],[40,-2],[65,1])]
  const ar:V=[k([1,-13],[31,-16],[48,-6],[61,-12],[70,-16]),k([1,1],[24,2],[37,-4],[59,4],[70,8]),k([1,3],[32,2],[48,-3],[70,5])]
  const ah:V=[k([1,-42],[17,-45],[37,-44],[52,-19],[60,-25],[70,-56]),k([1,2],[19,7],[37,-14],[57,-1],[70,3]),k([1,6],[13,4],[27,5],[39,-6],[61,3],[70,6])]
  const body=stand(shot('ama',22,0,{...view,stroke:.87,scarf:'none',seat:'none',prop:'none'}),
    {root:aroot,pelvis:ap,ribs:ar,feet:p.stance.feet,spread:4},ah)
  const chest=change(spin(ar),v=>apply(spin(ap),v))
  const center=add(body.job.pose.points.waist!,apply(chest,[k([1,-.068],[32,.079],[44,-.037],[70,-.161]),
    k([1,.495],[22,.572],[31,.696],[41,.931],[55,.786],[70,.571]),k([1,1.235],[34,1.27],[45,1.118],[70,1.234])]))
  const basis=change(spin([k([1,-34],[24,-32],[43,-38],[69,-44]),k([1,-26],[36,-24],[64,-17]),k([1,-9],[34,-15],[52,-1],[70,-8])]),v=>apply(chest,v))
  const free=p.grip.left
  const left={wrist:add(free.wrist,[k([1,0],[30,.032],[43,.185],[55,.066],[70,-.21]),
    k([1,0],[17,-.121],[37,.209],[45,.363],[56,.269],[70,-.281]),k([1,0],[34,.19],[46,.137],[70,.289])]),
    basis:change(free.frame,v=>apply(spin([k([1,0],[44,-9],[70,32]),k([1,0],[44,7],[70,21]),k([1,0],[46,-15],[70,34])]),v)),spec:free.hand.spec}
  const support=windSupport({center,basis,share:1,bearing:0,resistance:0,open:0,cradle:0,left})
  const a={...wield(body.job,support),stance:body,t,brace:undefined}
  const q=spring(t,t<=lift?pads:hand(lift,base).pads)
  const oBeat={...base.oBeat,time:t,keys:bright,focus:q.eye,blink:blink(t,23,48),drop:k([1,1],[22,-5],[30,9],[37,-6],[45,3],[58,-9],[66,21],[70,8])}
  const aBeat={...base.aBeat,time:t,keys:steady,focus:mix(q.eye,o.v.get('head'),ease(t,38,43)-ease(t,46,51)),blink:blink(t,13,58)}
  return {...base,t:frame.t,o,a,q,oBeat,aBeat,frame}
}
