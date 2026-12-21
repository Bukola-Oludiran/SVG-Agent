/** Follow-through for an airborne recoil. Distinguish rotation of the
 * airborne figure from flexion at the waist. Carry the toes with the
 * displaced shins. Never rotate the page or change limb lengths. */
import {poseBeat,type BeatInput,beatSchema} from './dynamics'
import {signOf,type Figure,type Side} from './pose'
import {lerp,clamp,rotate as orient,rad,X,Y,Z,type V} from './space'
import {flightPolicy} from './flight-policy'
export const follow={keep:0,hint:.5,mark:.82,full:1,carry:1.24}
export type FlightRule=Record<'flight'|'turn'|'hands'|'knees',keyof typeof follow>
export const simpleFlight:FlightRule={flight:'keep',turn:'keep',hands:'keep',knees:'keep'}
export function fallingPose(input:Figure,lead:Side,amount:number,rule:FlightRule=flightPolicy):Figure{
 if(input.phase!=='airborne'||input.support!=='none'||!(amount>=0&&amount<=1))throw Error('Use a free airborne figure and a strength from 0 to 1.')
 if(!amount||Object.values(rule).every(v=>v==='keep'))return input
 const s=structuredClone(input)
 const d=signOf(lead),near=lead==='left',far=near?'right':'left'
 const rotate=amount*follow[rule.flight]
 const turn=amount*follow[rule.turn]
 const hands=amount*follow[rule.hands]
 const fold=amount*follow[rule.knees]
 const drop=rotate*23
 // Compose around the local lateral axis, even in a rolled placement.
 const axis=(v:V)=>orient(orient(v,[0,-drop,0]),s.rotate)
 const [x,y,z]=[axis(X),axis(Y),axis(Z)]
 const pitch=Math.asin(clamp(-z[1],-1,1))
 const singular=Math.abs(Math.cos(pitch))<1e-7
 s.rotate=singular?[Math.atan2(-x[2],x[0])/rad,pitch/rad,0]:
      [Math.atan2(z[0],z[2])/rad,pitch/rad,Math.atan2(x[1],y[1])/rad]
 s.pelvicPitch=clamp(s.pelvicPitch+15*rotate,-45,45)
 s.hipTilt=clamp(s.hipTilt-d*9*rotate,-39,39)
 s.lean=clamp(s.lean+d*26*turn,-72,72)
 s.ribTilt=clamp(s.ribTilt-d*10*turn,-40,40)
 s.twist=clamp(s.twist+d*19*turn,-180,180)
 s.head=[s.head[0]-d*7*turn,s.head[1]+.33*drop,s.head[2]-d*7*turn]
 const move=(k:Side,first:boolean)=>{
    const m=k==='left'?s.leftArm:s.rightArm
    m.spread=clamp(m.spread+(first?-31:5)*hands,-97,127)
    m.swing=clamp(m.swing+(first?-18:8)*hands,-177,177)
    m.bend=clamp(m.bend+(first?-5:-7)*hands,2,145)
    m.pronation+=first?21*hands:-5*hands
    const l=k==='left'?s.leftLeg:s.rightLeg
    l.swing=clamp(l.swing-drop+(first?9:0)*fold,-169,169)
    l.stance=clamp(l.stance+(first?-3:13)*fold,-60,88)
    l.bend=clamp(l.bend+(first?11:17)*fold,12,150)
    l.swivel=clamp(l.swivel+(first?-5:-37)*fold,-101,101)
    l.foot=[l.foot[0],lerp(l.foot[1],clamp(l.bend-l.swing-(first?7:17),-45,117),
       clamp(Math.max(rotate,fold))),l.foot[2]]
 }
 move(lead,true);move(far,false)
 return s
}
export function performBeat(input:Parameters<typeof poseBeat>[0],request:BeatInput){
 const p=beatSchema.parse(request),actor=poseBeat(input,p)
 return p.beat==='recoil'?fallingPose(actor,p.lead,p.strength):actor
}
