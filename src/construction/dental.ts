/** The mouth before the lips. With +Y up and +Z forward, the front
 * half of a vertical cylinder sits between the nose and chin. Each
 * dental arch is a thick U, open toward the throat. The rounded part
 * of the U meets the two straight arms with a common tangent. */
import {type V,clamp,lerp} from './space'
import type {Planes} from './profile-form'

type Pose=(p:V)=>V
const half=Math.PI*.5
export function dentalCore(p:Planes,move:Pose){
 const k=p.dentalWidth
 const radius=.171*k
 const front=.362+p.muzzle
 const center=front-radius
 const roof=-.22,base=-.404+p.mouthLevel*.29
 const barrel=(t:number,v:number):V=>{
     const a=(t*2-1)*half
     return [radius*Math.sin(a),lerp(base,roof,v),center+radius*Math.cos(a)]
 }
 const depth=(x:number)=>center+Math.sqrt(Math.max(0,radius*radius-x*x))
 const station=(x:number)=>.5+Math.asin(clamp(x/radius,-1,1))/Math.PI
 const arch=(upper:boolean)=>{
    const reach=(upper?.129:.119)*k
    const run=(upper?.122:.114)*k
    const arm=(upper?.08:.078)*k
    const length=half*reach+arm
    const inset=(upper?.013:.016)
    const atY=(upper?-.316:-.31652)+p.mouthLevel
    const thick=(upper?.033:.028)*k
    const crown=upper?.041:-.036
    const frontZ=front-inset
    const halfArc=.5*half*reach/length
    const locate=(x:number)=>.5+.5*Math.asin(clamp(x/reach,-1,1))*reach/length
    // t is the position along the entire horseshoe, v goes from the
    // biting edge to the gum and u from the outer wall to the inner wall.
    // The inner rail follows the bend without closing across the palate.
    const neutral=(t:number,v=0,u=0):V=>{
       const side=Math.sign(t-.5)
       const distance=Math.abs(t*2-1)*length
       const a=Math.min(half,distance/reach)
       const b=Math.max(0,distance-half*reach)
       const x=side*(reach-thick*u)*Math.sin(a)
       const rise=.009*(1-Math.cos(a))+.007*b/arm
       // Round the leading edge of the crowns into the biting surface.
       // The inner boundary stays on its horseshoe.
       const bevel=(upper?.0044:.0028)*(1-u)*Math.max(0,1-v/.31)**2
       const z=frontZ-run+(run-thick*u-bevel)*Math.cos(a)-b
       return [x,atY+rise+crown*v,z]
    }
    const at=(t:number,v=0,u=0):V=>upper?neutral(t,v,u):move(neutral(t,v,u))
    const edge=(t:number)=>at(t)
    const atX=(x:number,v=0)=>at(locate(x),v)
    return {at,neutral,edge,atX,locate,halfArc,reach,run,arm,thick,frontZ,atY,crown}
 }
 const upper=arch(true),lower=arch(false)
 return {radius,center,front,roof,base,depth,barrel,station,upper,lower}
}
export type DentalCore=ReturnType<typeof dentalCore>
