/** Construct the paired clavicles and blades in chest coordinates.
 * Each collarbone can swing at the chest. Lift and reach change its
 * direction. A separate rigid triangle carries the socket on the back.
 * The artistic range of motion is only a guide to posing. */
import {type Back,scapulaSeat} from './scapula'
import {type V,type Frame,rad,add,sub,dist,norm,length,clamp,dot,rotate,turn,mix,X,Y,Z} from './space'
export const innerClavicle=(span:number,build:number,sign:number):V=>
    [sign*.0377*span*(1+(build-1)*.43),.064,.303*(1+(build-1)*.78)]
type Arm={spread:number;swing:number;shrug:number;reach?:{target:V};raise?:{elevation:number;plane:number}}
/** Measure elevation from the rib cage vertical. Sweep the lifting
 * plane from the side toward the front. Transport the elbow pole in
 * that very plane, including at full elevation. */
export function armDirection(sign:number,arm:Arm){
   const turnTo=(q:V)=>{
      if(!arm.raise)return rotate(q,[0,-arm.swing,sign*arm.spread])
      const a=arm.raise.plane*rad
      return turn(q,[-Math.sin(a),0,sign*Math.cos(a)],arm.raise.elevation)
   }
   return {upper:turnTo([0,-1,0]),forward:turnTo(Z)}
}
export function shoulderFrame(g:Frame,span:number,build:number,sign:number,arm:Arm,solved?:V,back?:Back){
   const medial=innerClavicle(span,build,sign)
   const neutral:V=[sign*(span*.5-.014),.122,-.061]
   const bar=dist(medial,neutral)
   const local=solved??(arm.reach?sub(arm.reach.target,g.point([sign*span*.5,0,0])):undefined)
   const v=local&&length(local)>1e-5?
      [X,Y,Z].map(a=>dot(g.vector(a),norm(local))) as V:
      armDirection(sign,arm).upper
   const degrees=Math.acos(clamp(-v[1],-1,1))/rad
   const lift=clamp((degrees-18)/152)
   const forward=clamp(v[2],-.67,1)
   const late=lift*lift*(3-2*lift)
   const shrug=.217*lift+.123*late+arm.shrug
   // Do not add a full shrug to a shoulder that is already near the
   // neck. Preserve lateral room for the medial edge on either side of
   // the spine. Use the remaining length for forward and backward glide.
   const rise=neutral[1]+shrug-medial[1]
   const dy=rise<=.5*bar?rise:bar*(.5+.186*Math.tanh((rise/bar-.5)/.186))
   const minimum=bar*(.707-.076*lift)
   const available=Math.sqrt(Math.max(0,bar**2-dy**2-minimum**2))
   const dz=clamp(neutral[2]+.158*forward-.083*late-medial[2],-available,available)
   const dx=Math.sqrt(Math.max(0,bar**2-dy**2-dz**2))
   const acromion=add(medial,[sign*dx,dy,dz])
   const swivel=sign*(lift*26+late*12.7+arm.shrug*6.3)
   // On a forward reach the medial border moves OUT and around the
   // cage. The blade's rear surface must stay behind the socket.
   const tilt=-lift*12.25+3.5*forward
   const glide=sign*(-20.8*forward+lift*4.7)
   const rotateBlade=(x:number,y:number,z:number)=>rotate([sign*x*span/1.66,y,z*(1+(build-1)*.55)],
       [glide,tilt,swivel])
   const seat=back&&scapulaSeat(back,sign,build,acromion,rotateBlade(-.498,-.799,-.307),
      rotateBlade(-.553,-.285,-.346),rotateBlade(-.583,-.149,-.329),lift,forward,arm.shrug)
   const at=(x:number,y:number,z:number)=>{
     const v=rotateBlade(x,y,z)
     return g.point(add(acromion,seat?seat.rotate(v):v))
   }
   const shoulder=at(.014,-.122,.061)
   const end=g.point(acromion)
   const spine=at(-.553,-.285,-.346)
   const inner=at(-.583,-.149,-.329)
   const blade=at(-.498,-.799,-.307)
   const pocket=at(-.081,-.123,-.048)
   const scapula=mix(mix(spine,blade),pocket,.20)
   return {medial:g.point(medial),acromion:end,shoulder,spine,inner,blade,pocket,scapula,
      contact:seat?.metrics(),
      cape:at(-.142,-.066,-.251),bar,swivel,tilt,glide,lift,elevation:degrees,shrug:acromion[1]-neutral[1],
      lateral:acromion[0]/neutral[0],forward:acromion[2]-neutral[2]}
}
export type Girdle=ReturnType<typeof shoulderFrame>
