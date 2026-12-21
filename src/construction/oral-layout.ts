/** Open a slit in the curved mask. The two edges separate at the center
 * but always share the same three-dimensional corners. */
import type {FaceStyle} from './head'
import type {DentalCore} from './dental'
import {clamp,lerp} from './space'
const gauss=(x:number,r:number)=>Math.exp(-((x/r)**2))
const ease=(v:number)=>clamp(v)**2*(3-2*clamp(v))
type Levels={seam:number,gap:number,upperR:number,lowerR:number,bow:number,pull:number}
export function oralLayout(s:FaceStyle,c:DentalCore,f:Levels){
 const d=s.planes!
 const nominal=(.118+.011*s.expressive)*d.mouthWidth*(1-.69*s.purse)*(1+.243*(s.acting?.stretch??0))
 const width=Math.min(nominal,c.radius*.94)
 const spread=c.station(width)-.5
 const angle=Math.PI*spread
 const xAt=(t:number)=>c.barrel(.5+spread*(2*t-1),.5)[0]
 const across=(x:number)=>.5+.5*Math.asin(clamp(x/c.radius,-1,1))/angle
 const smile=ease((s.smile+.08)/.57)
 const pull=f.pull*lerp(.86,.658,smile)*d.cornerLift
 const height=.019*s.mouthTilt
 const cut=(t:number)=>{
    const x=xAt(t),fraction=clamp(x/width,-1,1),a=Math.abs(fraction)
    const mass=(u:number,r:number)=>gauss(a-u,r)+gauss(a+u,r)
    const k=a>1-1e-8?0:Math.max(0,1-a*a)
    const center=gauss(a,.213)
    const wing=mass(.391,.247)
    const pillow=mass(.306,.308)
    const node=ease((a-.745)/.255)
    // The center of the upper lip comes down between the two lobes
    // below it. Along the closed edge every turn must be complementary.
    const undulation=(1-center)*(.00235+f.bow*.82)-.0021*a*a+
      .0022*(wing-2*gauss(.391,.247))*k
    const swoop=a**2.14*(1-.051*node)+.051*node
    const base=f.seam+height*fraction+pull*swoop
    const open=f.gap*k**(.721+.123*smile-.147*s.purse)
    // A closed lip shares the bow. As it opens the lower cushions
    // unwind into a single broad sweep from one corner to the other.
    const low=lerp(undulation,undulation*a*a-.0018*(pillow-2*gauss(.306,.308))*k,ease(f.gap/.017))
    const gap=open+(undulation-low)*.5
    const y=base+.5*(undulation+low)
    const upperR=f.upperR*k**.62*(1+.29*(1-center)+.056*(wing-2*gauss(.391,.247)))
    const lowerR=f.lowerR*k**.77*(1+.158*(pillow-2*gauss(.306,.308)))
    return {x,y,a,k,gap,upperR,lowerR,node,wing,pillow,center}
 }
 const wall=(x:number,y:number)=>{
   const a=Math.abs(x)/width
   if(a>1.26)return 0
   const q=cut(clamp(across(x)))
   const top=q.y+q.gap,bottom=q.y-q.gap
   const bleed=.0025+.0015*(1-q.node)
   const high=ease((top+bleed+q.upperR*.53-y)/(bleed+q.upperR*.45))
   const low=ease((y-bottom+bleed+q.lowerR*.58)/(bleed+q.lowerR*.5))
   return high*low*ease((1.021-a)/.164)
 }
 return {cut,across,width,xAt,angle,wall,smile}
}
