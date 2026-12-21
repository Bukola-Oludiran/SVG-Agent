/** Five starting gestures for a strong depth study. Build the body
 * first. The lens pass can also be used alone on an existing gesture. */
import {z} from 'zod'
import {performBeat} from './flight'
import {figureItem,signOf,type Figure} from './pose'
import {clamp,type V} from './space'
export const depthSubjects=['fist','palm','sole','knee','head'] as const
export const approachSchema=z.object({
    focus:z.enum(depthSubjects),lead:z.enum(['left','right']).default('right'),
    force:z.number().finite().min(0).max(1).default(1),
    side:z.enum(['either','inside','outside']).default('either'),
}).strict()
export type DepthSubject=typeof depthSubjects[number]
export type Approach=z.input<typeof approachSchema>
type Arm=Figure['leftArm']
type Leg=Figure['leftLeg']
export function advancingPose(model:z.input<typeof figureItem>,request:Approach):Figure{
 const {focus,lead,force}=approachSchema.parse(request)
 const high=focus==='sole'||focus==='knee',air=focus==='head',open=focus==='palm'
 const other=lead==='left'?'right':'left'
 const s=performBeat(model,{beat:open||high?'bound':'sprint',lead:high?other:lead,strength:.62+.33*force})
 const d=signOf(lead)
 s.lean=d*(air?3:high?7:-8)
 s.forward=air?77:high?(focus==='sole'?-17:6):open?38:25
 s.twist=d*(air?-9:high?22:-24)
 s.ribTilt=d*(air?12:high?9:-9)
 s.hipTilt=d*(air?-4:high?16:-7)
 s.pelvicPitch=air?37:high?-8:14
 s.head=[d*(air?16:high?-21:13),air?-62:high?16:-s.forward*.69,d*(air?-12:high?-8:5)]
 const set=(a:Arm,swing:number,spread:number,bend:number,swivel:number,pronation:number,wrist:V=[0,0,0]):Arm=>
    ({...a,swing:clamp(s.forward+swing,-178,178),spread,bend,swivel,pronation,wrist})
 const arm=s[`${lead}Arm`],away=s[`${other}Arm`]
 if(air){
    const wing=(a:Arm,plane:number,elevation:number,splay:number,bend:number):Arm=>
       ({...a,raise:{plane,elevation},swing:0,spread:0,bend,swivel:splay,pronation:74,
        hand:{...a.hand,spread:1.18,cup:.13,bends:[[0,9,3],[4,9,6],[9,12,7],[17,14,9]]}})
    s[`${lead}Arm`]=wing(arm,28,73,23,9)
    s[`${other}Arm`]=wing(away,7,101,54,27)
 }else if(high){
    s[`${lead}Arm`]=set(arm,-38,62,47,12,47)
    s[`${other}Arm`]=set(away,35,28,87,37,66)
    s[`${other}Arm`].hand={...away.hand,cup:.47,spread:.16,bends:[[47,81,30],[54,89,36],[58,92,40],[68,93,48]]}
 }else{
    const front=open?set(arm,79,15,14,25,86,[d*7,-55,d*9]):set(arm,83,13,9,16,142,[0,-15,-d*2])
    front.hand=open?{...arm.hand,thumb:[18,47,11,14],spread:1.62,cup:.17,
      bends:[[-4,8,3],[2,11,4],[16,24,8],[27,29,16]]}:
      {...arm.hand,cup:.68,spread:.042,bends:[[71,98,55],[75,100,54],[80,102,55],[82,102,49]],
       thumbRoll:55,thumb:[103,43,4,36]}
    s[`${lead}Arm`]=front
    s[`${other}Arm`]=open?set(away,-55,57,42,24,64):set(away,-23,37,111,24,53)
 }
 const leg=(l:Leg,swing:number,bend:number,stance:number,pitch:number,yaw:number,swivel=0):Leg=>
   ({...l,swing,bend,stance,foot:[yaw,pitch,0],swivel})
 if(high){
   s[`${lead}Leg`]=focus==='sole'?leg(s[`${lead}Leg`],99,16,14,-68,d*9,13):
        leg(s[`${lead}Leg`],104,131,19,37,d*8,-18)
   s[`${other}Leg`]=leg(s[`${other}Leg`],-32,49,18,96,-d*13,7)
 }else if(air){
   s[`${lead}Leg`]=leg(s[`${lead}Leg`],-57,26,21,99,d*19)
   s[`${other}Leg`]=leg(s[`${other}Leg`],-19,84,18,111,-d*19)
 }else if(open){
   s[`${lead}Leg`]=leg(s[`${lead}Leg`],-29,73,21,104,d*11)
   s[`${other}Leg`]=leg(s[`${other}Leg`],46,88,31,55,-d*21)
 }
 return figureItem.parse(s)
}
