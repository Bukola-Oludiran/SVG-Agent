/** A palm-up catch. Work in metacarpal coordinates first. The handle
 * rotates freely in two end bearings. The skin stays on the spindle. */
import {type V,X,Y,Z,O,mul,add,sub,dot,lerp,clamp,norm,cross} from '../space'
import {handSize} from '../life/company'
import {type HandSpec,type Character,articulate} from '../handoff/hand'
import {handStyle,handSkeleton} from '../extremities'
import {unit,change,apply,reverse} from '../handoff/geometry'
import {padGap,fitPad} from '../grasp'
import {type SurfaceName,press,receiving} from '../handoff/grip'
import {type Position} from '../winding/grip'
import {type ArmSeat} from '../handoff/load'

export const radius=.065
const wrap=['index','middle','ring','little','thumb'] as const
function seat(actor:Character){
  const size=handSize(actor),cup=.34
  const initial=handSkeleton(handStyle.parse({side:'left',cup,grasp:{radius:radius/size}}))
  const spec:HandSpec={side:'left',cup,size,wrist:O,basis:unit,thumb:initial.pads[4]!.angles,
    fingers:initial.pads.slice(0,4).map(x=>x.angles) as HandSpec['fingers']}
  // Set the near side of the shaft deeper into the palm. The fifth
  // metacarpal must clear it all the way from extension to opposition.
  const center:V=[0,.387*size,initial.handle!.center[2]*size]
  const read=(part:string)=>{
    const s=articulate(actor,spec).drawing.surfaces.find(k=>k.name===part)!
    return padGap({center,radius},s.rows,!s.open)
  }
  for(let i=0;i<6;i++)center[2]-=read('palm').clearance-1e-9
  for(const [i,name] of wrap.entries()){
    const a=i===4?spec.thumb:spec.fingers[i]!
    const result=fitPad(name,[...a],angles=>{
      Object.assign(a,angles)
      return read(name)
    })
    Object.assign(a,result.angles)
    if(Math.abs(read(name).clearance)>2e-7)throw Error('Unseated '+actor+' '+name)
  }
  return {center,spec}
}
const gloves=new Map<Character,ReturnType<typeof seat>>()
/** First the palm, then three overlapping waves of fingers, then the
 * thumb. Only the part already touching the bar can take pressure. */
export const closed:Record<SurfaceName,number>={palm:0,little:.53,ring:.67,middle:.76,index:.84,thumb:1}
export function cradle(actor:Character,pose:Position,closure:number){
  if(!gloves.has(actor))gloves.set(actor,seat(actor))
  const {center,spec:s}=gloves.get(actor)!
  if(closure!==clamp(closure))throw Error('Close the hand from zero to one')
  const phase=(a:number,name:SurfaceName)=>{
    const f=clamp((closure-a)/(closed[name]-a))
    return f*f*(3-2*f)
  }
  const hand=structuredClone(s)
  const palm={x:mul(X,-1),y:Z,z:Y}
  hand.basis=change(palm,v=>apply(pose.basis,v))
  hand.wrist=add(pose.center,apply(hand.basis,center),-1)
  const spread=[[5,6,13,7],[1,5,10,5],[-3,7,11,7],[-7,6,15,8],[54,69,4,3]]
  for(const [i,name] of wrap.entries()){
    const a=i===4?hand.thumb:hand.fingers[i]!
    const progress=phase([.125,.06,.036,0,.19][i]!,name)
    for(let j=0;j<4;j++)a[j]=lerp(spread[i]![j]!,a[j]!,progress)
  }
  return hand
}
/** Re-measure in the rigid handle frame. Also used on approaching
 * hands where the bar can come through the open web. */
export function gaps(hand:ArmSeat['hand'],bar:Position){
  const local=(p:V)=>reverse(bar.basis,sub(p,bar.center))
  return hand.drawing.surfaces.map(s=>{
    const {point,clearance}=padGap({center:O,radius},s.rows.map(r=>r.map(local)),!s.open)
    return {part:s.name,x:point[0],clearance,point:add(bar.center,apply(bar.basis,point)),
      normal:Math.hypot(point[1],point[2])<1e-9?Y:apply(bar.basis,norm([0,point[1],point[2]]))}
  })
}
export function bear(seat:ArmSeat,bar:Position,closure:number,force:V,effort:number){
  if(effort!==clamp(effort)||closure!==clamp(closure)||seat.hand.spec.side!=='left')
    throw Error('Check effort, grip and hand side')
  const readings=gaps(seat.hand,bar)
  for(const part of receiving){
    if(closure<closed[part])continue
    const pad=readings.find(q=>q.part===part)!
    if(Math.abs(pad.x)>.39||Math.abs(pad.clearance)>1e-6)throw Error('Lost the handle at '+part)
    const strength=part==='palm'?1:.68+.32*clamp(-dot(pad.normal,Y))
    seat.contacts.push(press(seat.hand,part,effort*strength,pad))
  }
  seat.load=effort
  seat.force=force
  seat.torque=cross(sub(bar.center,seat.wrist),force)
  return readings
}
