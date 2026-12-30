/** Head design in units of crown-to-chin height. Two elevation curves
 * and a plan at each level define the skull and the seats for its parts.
 * These are drawing controls, not population averages. */
import {z} from 'zod'
import {clamp,lerp,type V,tau} from './space'
import type {eyeGeometry} from './eyes'
import type {FaceStyle} from './head'
import {oralLayout} from './oral-layout'
import {sideStations} from './side-rule'
import {sidePolicy} from './side-policy'
import {profile} from './sections'
import {cranialArc} from './occipital'
import {mandibularMotion,jawSections} from './mandible'
const proportion=(lo:number,hi:number)=>z.number().finite().min(lo).max(hi).default(1)
const offset=(limit:number,value=0)=>z.number().finite().min(-limit).max(limit).default(value)
const breadth=(a:number,b:number)=>z.number().finite().min(a).max(b)
// Optional full widths, in head heights, for an authored character.
// A single profile controls the surface from the vault to the chin.
export const headWidths=z.object({
  vault:breadth(.39,.824),temple:breadth(.45,.91),orbit:breadth(.5,.924),
  cheek:breadth(.456,.92),ramus:breadth(.393,.92),angle:breadth(.294,.873),
  chin:breadth(.136,.715),
}).strict()
export const planeDesign=z.object({
  widths:headWidths.optional(),
  // Permanent design choices. An acting cue changes what the actor is
  // doing now. These choices persist through every expression.
  character:z.object({
    browArch:offset(1),browRest:offset(1),browWeight:proportion(.45,1.88),
    lowerLid:z.number().finite().min(0).max(1).default(0),
    underChin:z.number().finite().min(0).max(1).default(0),
    hairline:offset(.099),
  }).strict().optional(),
  eyeSpacing:proportion(.885,1.155),
  eyeLevel:offset(.045),
  eyeOpening:proportion(.75,1.22),
  irisSize:proportion(.74,1.26),
  pupilSize:proportion(.6,1.33),
  eyeSweep:proportion(.75,1.22),
  socketInset:z.number().finite().min(.012).max(.074).default(.041),
  eyeWrap:offset(.087),
  earAdvance:offset(.116),
  earLift:offset(.075),
  earHeight:proportion(.76,1.15),
  earWidth:proportion(.68,1.32),
  earTilt:offset(18),
  rimWidth:proportion(.74,1.32),
  lobeWidth:proportion(.74,1.36),
  earFlare:proportion(.56,1.42),
  earForm:z.enum(['cup','oval']).default('cup'),
  cheekLead:offset(.045,.012),
  jawDepth:proportion(.84,1.27),
  jawRule:z.enum(['simple','fitted']).default('fitted'),
  // Opening spent on the lips before the jaw follows, in closed head heights.
  lipTravel:z.number().finite().min(0).max(.09).optional(),
  jawSwing:z.number().finite().min(0).max(1.34).default(1),
  hingeAdvance:offset(.022),
  jawAngleHeight:offset(.023),
  jawSweep:z.number().finite().min(-.75).max(1.36).default(0),
  angleAdvance:offset(.049),
  chinSeat:offset(.04),
  forehead:offset(.045),
  dome:proportion(.91,1.18),
  skullRadius:z.number().finite().min(.355).max(.401).default(.38),
  temple:proportion(.86,1.16),
  cheek:proportion(.85,1.18),
  jawTurn:proportion(.75,1.25),
  chinWidth:proportion(.68,1.39),
  chinRound:z.number().finite().min(0).max(1.4).default(0),
  chinLead:offset(.064),
  noseWidth:proportion(.66,1.4),
  tipLift:z.number().finite().min(-.013).max(.03).default(.012),
  muzzle:offset(.043),
  lipLead:offset(.032),
  lipLine:z.enum(['free','diagonal']).default('free'),
  lowerFullness:proportion(.62,1.55),
  lipVolume:proportion(.64,1.44),
  dentalWidth:proportion(.84,1.18),
  mouthWidth:proportion(.65,1.34),
  mouthLevel:offset(.018),
  cornerLift:proportion(.65,1.46),
  bite:z.enum(['open','grin','covered','auto']).default('auto'),
  eyeRise:offset(.025,.006),
}).strict()
export type Planes=z.output<typeof planeDesign>
const bulge=(u:number,r:number)=>Math.exp(-(u*u)/(r*r))
const ease=(t:number)=>clamp(t)**2*(3-2*clamp(t))
/** The front is a height field for printed marks. The back of the head
 * folds back up beneath the occiput before the descending jaw. The two
 * patches meet along the same temple and jaw edge on both sides. */
export function designSurface(p:Planes,face:FaceStyle,globes?:ReturnType<typeof eyeGeometry>){
  const {nose,mouth,jaw,expressive:style,smile,purse}=face
  const s=sideStations(sidePolicy)
  const plumb=.375
  const tip=-.177+p.tipLift
  // Define the center profile once. The bow, opening and lip crests
  // give both the heights of the stations and the local radii of the rolls.
  const bow=(.0054-.0029*style)*(1-mouth)
  const pull=smile*(.053-.006*style)*(1-.54*purse)
  const gap=mouth*(.036+.021*style)*(.84+.16*smile**2)
  const plinth=.278+p.chinSeat+p.chinLead*.68
  const noseZ=plumb+s.nose*nose
  const earY=-.061+p.earLift,earZ=plumb-s.ear+p.earAdvance
  const motor=mandibularMotion(p,earY,earZ,2*gap,plinth,plumb+s.chin+p.chinLead,plumb+s.lower+p.muzzle+.011*purse)
  const bone=jawSections(p,motor,plumb-s.jaw85*p.jawDepth,plumb-s.jaw95*p.jawDepth)
  const {base,chinY,floor,yAt}=bone
  const core=motor.core
  const seam=-.22-.28/3+.006-.005*style+p.mouthLevel+bow-.138*pull-motor.drop*.478
  const top=seam+gap,bottom=seam-gap
  const upper=top+Math.min((-.22-top)*.41,.0118*p.lipVolume)
  const lower=bottom-Math.min((bottom-chinY-.011)*.411,.0196*p.lipVolume*p.lowerFullness)
  const upperR=Math.min((-.22-top)*.94,.0346*p.lipVolume)
  const lowerR=Math.min((bottom-chinY-.009)*.765,.048*p.lipVolume*p.lowerFullness)
  const lips=oralLayout(face,core,{seam,gap,upperR,lowerR,bow,pull})
  const chin=motor.face[2]
  // A side-view guide descends from the tip of the nose toward the
  // underside of the chin. Fit the two high points at their actual
  // elevations. The fold goes inside it. The chin rounds forward.
  // This lives in the head, so the diagonal also turns with the face.
  const slope=(motor.seat[2]-noseZ)/(floor-tip)
  const diagonal=(y:number)=>noseZ+(y-tip)*slope
  const active=p.lipLine==='diagonal'
  const upperZ=(active?diagonal(upper):plumb+s.upper+p.muzzle)+p.lipLead+.012*purse
  const lowerZ=active?diagonal(lower)+.011*purse:
      lerp(plumb+s.lower+p.muzzle+.011*purse,motor.lowerLip[2],.78)
  const fold=lerp(lower,chinY,active?.427:.50)

  const foldZ=active?Math.min(chin-.009,lerp(chin,lowerZ,.50)-.019):lerp(chin,lowerZ,.58)-.021
  const wet=lerp(upperZ,lowerZ,.57)-.012
  const open=ease(gap/.016)
  const upperWet=lerp(wet,upperZ-(active?.012:.018),open),lowerWet=lerp(wet,lowerZ-(active?.008:.012),open)
  const reach=ease((gap-.02)/.038)
  const hollow=lerp(wet,core.upper.frontZ-.0025-.029*reach,open)
  const between:[number,number][]=gap>1e-6
    ?[[bottom,lowerWet],[seam-gap*.62,lerp(lowerWet,hollow,.57)],
      [seam,hollow],[seam+.56*gap,lerp(upperWet,hollow,.836)],
      [top-gap*.15,lerp(upperWet,hollow,.36)],[top,upperWet]]
    :[[seam,wet]]
  const dome=p.dome
  const crown=-.081-.14*(dome-1)
  // Profile turning points. Fullness controls the arc beneath the lip,
  // not which lip projects farther. Height is positive toward the crown.
  const stations=profile([
     [floor,base],[yAt(-.498),lerp(base,chin,.34)],[yAt(-.491),lerp(base,chin,.63)],[yAt(-.477),lerp(base,chin,.89)],[chinY,chin],[fold,foldZ],
     [lerp(fold,lower,.52),lerp(foldZ,lowerZ,.62)],[lower,lowerZ],
     [lerp(lower,bottom,.39),lerp(lowerZ,lowerWet,.16)],...between,
     [upper,upperZ],[lerp(upper,-.22,.31),lerp(upperZ,.361+p.muzzle*.59,.37)],
     [lerp(upper,-.22,.68),lerp(upperZ,.361+p.muzzle*.59,.88)],
     [-.22,.361+p.muzzle*.59],[-.204,.366+nose*.029],
     [lerp(-.204,tip,.69),noseZ-.006],
     [tip,noseZ],[tip+.017,noseZ-.005],[tip+.055,lerp(noseZ,.339,.44)],
     [-.042,.355+.01*nose],[.001,.356],[.07,plumb],
     [.171,.367+p.forehead*.46],[.27,.328+p.forehead],[.352,.257+p.forehead*.73],
     [.42,.163+p.forehead*.42],[.475,.052],[.495,crown+.06],[.5,crown+.004],
  ])
  // A round chin has a horizontal tangent at its base and a vertical
  // tangent at its forward point. The inclined guide touches the base.
  const relief=(y:number)=>{
    if(!active||y>=chinY)return stations(y)
    const h=clamp((y-floor)/(chinY-floor))
    return lerp(base,chin,Math.sqrt(h*(2-h)))
  }
  const occiput=cranialArc(p.skullRadius,plumb-.897*dome,bone,crown-.004,plumb-s.back20*dome)
  const rear=(u:number)=>occiput.at(u)[2]
  const temple=profile([[floor,-.081],[-.205,-.081],[-.095,-.058],[.023,-.068],
    [.225,-.081],[.38,-.067],[.5,crown]])
  const side=(y:number)=>lerp(temple(y),bone.side(y),ease((-.13-y)/.098))
  const hull=profile([
    [floor,.006],[yAt(-.498),.043],[yAt(-.49),.078],[yAt(-.47),.115],[yAt(-.45),.142],
    [yAt(-.402),.198],[yAt(-.35),.256],[yAt(-.297),.297],[yAt(-.223),.324],[-.172,.342],[-.11,.353],
    [-.008,.346],[.075,.361],[.212,.36],[.31,.327],[.385,.274],[.453,.182],
    [.49,.088],[.5,.005],
  ])

  const chinStart=yAt(-.257),chinEnd=yAt(-.491),fall=yAt(-.375)
  const turnY=yAt(-.325)
  const b=p.widths
  // The bottom three sections descend with the jaw. The temporal
  // section and the mounting point of each ear never ride that motion.
  const designed=b?profile([
    [floor,.006],[yAt(-.498),b.chin*.1],[yAt(-.49),b.chin*.199],
    [yAt(-.47),b.chin*.331],[yAt(-.43),b.chin*.5],[yAt(-.32),b.angle*.5],
    [-.225,b.ramus*.5],[-.11,b.cheek*.5],[.012,b.orbit*.5],
    [.16,b.temple*.5],[.316,b.vault*.5],[.39,b.vault*.412],
    [.456,b.vault*.266],[.49,b.vault*.132],[.5,.005],
  ]):undefined
  const width=(y:number)=>{
    if(designed)return designed(clamp(y,floor,.5))
    // Carry the chin width into the whole lower fan. A short transition
    // would create a waist between the mandible and the chin in front.
    const t=lerp(ease((-.345-y)/.093),ease((chinStart-y)/(chinStart-chinEnd)),clamp(p.chinRound))
    return hull(clamp(y,floor,.5))*lerp(1,jaw,ease((-y-.12)/.245))*(1+(p.temple-1)*bulge(y-.158,.136)
        +(p.cheek-1)*bulge(y+.11,.079)+(p.jawTurn-1)*bulge(y-lerp(-.325,turnY,ease((-.23-y)/.085)),.082)+(p.chinWidth-1)*t)
  }
  // A separate cheek and oral cylinder sit underneath the nose. The mouth
  // disappears around this mass at either corner, even in a level view.
  const baseFace=profile([[floor,base],[yAt(-.465),chin-.011],[yAt(-.417),chin-.037],
    [yAt(-.376),.315+p.muzzle*.6-motor.drop*.37],[-.31,.328+p.muzzle*.8],[-.237,.327],[-.145,.327],
    [-.083,.293],[-.032,.283],[.029,.288],[.07,.358],[.144,.361],[.5,crown]])
  // The tooth-bearing mass fills the interval below the nose, then
  // slopes in above the chin. Recess just the region covered by the lips.
  const bedTop=top+upperR,bedBottom=bottom-lowerR
  // First fit the half-cylinder. Then depress only the aperture for
  // the two rows of teeth. Its rim is covered by the two lip returns.
  const supportDepth=(y:number)=>{
    const z=relief(y)
    if(y<=bedBottom||y>=bedTop)return z
    const a=ease((y-bedBottom)/(.58*lowerR))*ease((bedTop-y)/(.61*upperR))
    return lerp(z,Math.min(core.front,z-.007),a)
  }
  // The cheek descends from the zygomatic arch to the mandible. Use a
  // broad set of sections here. Carrying each short lip and jaw station
  // across this surface creates a second convexity beside the mouth.
  const crest=-.126,low=yAt(-.398),mid=yAt(-.32)
  const arcAt=(f:(h:number)=>number)=>{
    const a=f(crest),b=f(mid),c=f(low)
    // A quadratic in height fitted through all three sections.
    const m=(mid-crest)/(low-crest)
    const lift=(b-lerp(a,c,m))/(m*(1-m))
    return (t:number)=>lerp(a,c,t)+t*(1-t)*lift
  }
  const railAt=arcAt(side)
  const cheekPlane=(a:number,y:number,z:number)=>{
    if(y>=-.080||y<=low||a<=lips.width)return z
    const t=(y-crest)/(low-crest),u=clamp(a/width(y))
    const f=ease((a-lips.width)/.054)
      *ease((-.080-y)/.064)*ease((y-low)/.081)
    if(!f)return z
    const edge=lerp(side(y),railAt(t),1-u*u)
    const plane=lerp(edge,.31-.012*t*t,Math.sqrt(Math.max(0,1-u*u)))
    const cushion=(.04+p.cheekLead*.88)*bulge(a-.175,.109)*(1-.18*t-.82*t*t)*ease((1-u)/.265)
    return lerp(z,Math.min(plane+cushion,relief(y)),f)
  }
  const depth=(x:number,y:number,back=false,cavity=true,substrate=false,hole=true)=>{
    y=clamp(y,floor,.5)
    const a=Math.abs(x),u=clamp(a/width(y)),edge=side(y)
    const arc=Math.sqrt(Math.max(0,1-u*u))
    if(back)return bone.back(y,arc,rear(y),edge)
    const active=clamp((1-u)*13)
    const brow=bulge(y-.072,.052)
    const cheek=bulge(y+.119,.083)
    const mouthZone=bulge(y-seam,.080)
    const noseZone=ease((y+.238)/.047)*ease((.057-y)/.084)
    const cut=bulge(y+.006,.078)
    const foundation=lerp(baseFace(y),relief(y),ease((y-.08)/.081))
    // The front of the chin has a tighter radius than the cheek. Roll
    // both wings away from the center without moving the profile,
    // the side rails or the front-view width.
    const pad=p.chinRound*ease((fall-y)/(fall-chinEnd))
    const breadth=pad?lerp(arc,arc**(1+1.74*pad),.86):arc
    const support=lerp(edge,foundation,breadth)
    const w=lerp(.126+.046*bulge(y+.442,.055),(.046+.014*bulge(y,.077))*p.noseWidth,noseZone)
    const central=(relief(y)-foundation)*bulge(a,w)
    const wing=.036*nose*bulge(a-.052*p.noseWidth,.024*p.noseWidth)*bulge(y+.202,.018)*ease(a/.031)
    const cheekbone=bulge(a-.204,.091)*(.046+p.cheekLead)*cheek
      +.033*brow*bulge(a-.166,.093)
      -.007*bulge(a-.212,.08)*bulge(y+.24,.041)
      // The cheek pad turns round the oral cylinder. Leave flesh between
      // an open corner and the outside edge at three-quarter angles.
      +(.008+.009*smile)*mouthZone*bulge(a-.151,.052)*ease((a-.095)/.058)*ease((.213-a)/.049)
    const blend=ease((a-.146)/.108)
    const corner=plumb-s.eye-p.eyeWrap
    const sideOrb=lerp(corner+.004,corner-.003,ease((a-.245)/.046))
    const rim=lerp(support,Math.min(support,sideOrb),blend*ease((.333-a)/.073))
    const temple=.032*bulge(a-.30,.046)*bulge(y-.007,.095)
    // The separate bridge and its two wings plug into a recessed bed.
    const bed=substrate?ease((y+.228)/.023)*ease((.075-y)/.062):0
    const oral=substrate?ease((y-floor-.025)/.048)*ease((-.219-y)/.005):0
    const profileHeight=lerp((central+wing)*(1-bed),(supportDepth(y)-foundation)*bulge(a,w),oral)
    const shape=support+active*(profileHeight+cheekbone+temple+(rim-support)*cut)
    let result=Math.min(shape,relief(y)-Math.min(.43*a*a,.009)*active)
    if(oral>0&&a<core.radius&&y<-.206&&y>floor+.03){
      const factor=ease((1-a/core.radius)/.34)*ease((y-floor-.05)/.07)*ease((-.216-y)/.056)
      const cylinder=core.depth(a)+supportDepth(y)-core.front
      const merge=1-.64*clamp(p.chinRound)*ease((a/lips.width-.74)/.44)*ease((top-y)/.056)
      result=lerp(result,cylinder,factor*ease(a/.058)*.74*merge)
      // The corners turn into the cheek just past the canines.
      const corner=ease((a/lips.width-.52)/.47)*ease((1.36-a/lips.width)/.34)
      result-=.019*corner*bulge(y-lips.cut(x>0?1:0).y,.048)
      // Where the mouth ends, the cheek covers the lateral edge of
      // the cylinder. Let the broad plane continue to the jaw without
      // repeating the central lip groove on the outside of the face.
      const veil=clamp(2*p.chinRound)*ease((a-.051)/.052)*ease((bottom+.012-y)/.032)
        *ease((y-fold+.03)/.036)*ease((core.radius-a)/.031)
      if(veil>0)result=lerp(result,support+.011*bulge(y-bottom,.064)+cheekbone,veil)
      // A lateral pad bridges the lower lip and the chin on both sides
      // of the central fold. It must end before the edge of the section.
      const cheekBand=bulge(a-core.radius*.701,core.radius*.337)*ease((width(y)-a)/.067)
      const bridge=bulge(y-lerp(fold,lower,.196),Math.max(.023,(lower-chinY)*.327))
      const mantle=.0245*clamp(p.chinRound*1.8)*cheekBand*bridge*ease(a/.065)*ease((core.radius-a)/.028)
      if(mantle>0)result=Math.max(result,Math.min(result+mantle,relief(y)-.37*a*a))
      const inlet=hole?lips.wall(x,y):0
      if(inlet>0)result=lerp(result,Math.min(result,core.depth(a)-.071-.49*motor.drop),inlet)
    }
    result=cheekPlane(a,y,result)
    // The shallow plane under the inner eye leads into the ala. Back the
    // crest with a broad maxillary surface before fitting the nose.
    if(substrate&&a>.045&&a<.18&&y<-.095&&y>-.251){
      const t=ease((a-.045)/.044)*ease((-.095-y)/.05)*ease((y+.251)/.041)
      const end=cheekPlane(.18,y,result)
      const inner=.344+.21*p.cheekLead+.029*(y+.156)
      const u=clamp((a-.062)/.118)
      const pad=lerp(inner,end,u*(.46+.54*u))
      result=lerp(result,Math.min(pad,relief(y)),t*ease((.18-a)/.024))
    }
    if(!globes || !active || !cavity) return result
    const c=globes.origin(1), r=globes.R
    const dx=(a-c[0])/r,dy=(y-c[1])/r
    const radial=dx*dx+dy*dy
    const ball=c[2]+r*Math.sqrt(Math.max(0,1-radial))
    const hollow=Math.min(result,ball-.024)
    const buried=Math.max(result,ball+.004)
    // Leave enough room for the eye itself. Roll the bone back over
    // the equator to keep the hollow behind a continuous orbital rim.
    const action=face.acting?.[x<0?'right':'left']
    const travel=action?Math.max(0,dy>0?action.upper:-action.cheek):0
    // The soft recess follows a lifted lid. Keep the broad rim and
    // the skull profile unchanged. Cover the globe beyond the hood.
    const socket=(Math.abs(dx)/.932)**3+(Math.abs(dy)/(.668+.206*travel))**3
    const seat=lerp(hollow,buried,ease((socket-.9)/.25))
    const surround=ease((1.37-socket)/.18)*active
    return lerp(result,seat,surround)
  }
  const point=(x:number,y:number,h=0):V=>[x,y,depth(x,y)+h]
  const at=(t:number,y:number,substrate=false):V=>{
    y=clamp(y,floor,.5)
    const a=Math.sin(tau*t),v=Math.cos(tau*t)
    if(v<0){
       const [,level,z]=occiput.at(y)
       const r=bone.radius(y)
       const h=lerp(y,level,ease((-v-r)/(1-r)))
       return [width(h)*a,h,bone.back(y,-v,z,side(y))]
    }
    const x=width(y)*a
    return [x,y,depth(x,y,false,true,substrate)]
  }
  // The ear root belongs to the fixed temporal plane. The throat,
  // rear contour and swinging jaw must never displace its seat.
  const socketBack=profile([[-.20,plumb-s.back70*dome],[-.113,plumb-.843*dome],
    [0,plumb-s.back50*dome],[.11,plumb-.886*dome]])
  const q=clamp((earZ-temple(earY))/(socketBack(earY)-temple(earY)),0,.88)
  const earX=width(earY)*Math.sqrt(1-q*q)+.012
  const ear=(sign:number):V=>[sign*earX,earY,earZ]
  const cranium=(t:number,y:number)=>at(t,y,true)
  const bed=(x:number,y:number)=>depth(x,y,false,true,true)
  const socket=(x:number,y:number)=>depth(x,y,false,true,true,false)
  const behind=(y:number)=>y>=occiput.center[1]?occiput.at(y)[2]:occiput.behind(y)
  return {occiput,diagonal,slope,core,lips,motor,bone,floor,chinY,yAt,behind,depth,width,point,at,cranium,bed,socket,outline:relief,tip,upper,lower,fold,ear,plumb,chin,seam,upperZ,lowerZ,top,bottom,bow,pull,gap,upperR,lowerR,corner:plumb-s.eye-p.eyeWrap}
}
