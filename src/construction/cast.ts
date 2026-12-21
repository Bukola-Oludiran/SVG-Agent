/** Design an original adult study. These are drawing choices. A head,
 * a build and an anatomy template may be freely combined. Bake the
 * result once, then move and act with the ordinary editable controls. */
import {z} from 'zod'
import {figureItem,type Figure} from './pose'
import {faceStyle,headItem,headSurface,type FaceStyle} from './head'
import {bodyMeasures,type Measures} from './proportions'
import {clamp,lerp} from './space'
import {castPolicy} from './cast-policy'
import type {ConstructionPlan} from './index'
export const headShapes=['square','long','pear','taper'] as const
export const bodyShapes=['lean','athletic','compact','broad'] as const
export const castSpec=z.object({
  shape:z.enum(headShapes).optional(),frame:z.enum(bodyShapes).optional(),
  template:z.enum(['neutral','female','male']).optional(),
  strength:z.number().finite().min(0).max(1).default(1),
}).strict().refine(o=>o.shape||o.frame,'Specify a head shape or frame.')
export type Cast=z.input<typeof castSpec>
export const contrast={base:0,quiet:.63,clear:1,bold:1.205}
type Level=keyof typeof contrast
export type CastRule=Record<'outline'|'jaw'|'profile'|'stature'|'girth',Level>
export const plainCast:CastRule={outline:'base',jaw:'base',profile:'base',stature:'base',girth:'base'}
type Block=typeof headShapes[number]
type Frame=typeof bodyShapes[number]
type Face={temple:number,cheek:number,jaw:number,turn:number,chin:number,round:number,lead:number,brow:number,
 nose:number,noseWidth:number,tip:number,mouth:number,ear:number,eye:number,spacing:number,rise:number,level:number,sweep:number}
const masks:Record<Block,Face>={
 square:{temple:1.081,cheek:1.072,jaw:1.184,turn:1.093,chin:1.244,round:.365,lead:.046,brow:.021,
   nose:1.188,noseWidth:1.12,tip:-.009,mouth:1.12,ear:1.08,eye:.883,spacing:1.06,rise:.001,level:.004,sweep:-.36},
 long:{temple:.887,cheek:.89,jaw:.876,turn:.998,chin:.899,round:.592,lead:.013,brow:-.017,
   nose:1.408,noseWidth:.811,tip:-.011,mouth:.853,ear:1.045,eye:.823,spacing:.924,rise:.002,level:.024,sweep:.51},
 pear:{temple:.936,cheek:1.08,jaw:1.153,turn:1.052,chin:1.239,round:.823,lead:.003,brow:.016,
   nose:.832,noseWidth:1.251,tip:.024,mouth:.941,ear:.85,eye:.998,spacing:1.054,rise:-.008,level:.017,sweep:.26},
 taper:{temple:1.044,cheek:.986,jaw:.874,turn:.968,chin:.756,round:.685,lead:.021,brow:.009,
   nose:1.053,noseWidth:.89,tip:.012,mouth:.953,ear:.88,eye:1.014,spacing:.955,rise:.021,level:-.012,sweep:-.075},
}
// Full widths on seven rings. A tapered jaw and a narrow cranium are
// separate decisions. Do not shear or scale a finished face in 2D.
const blocks:Record<Block,[number,number,number,number,number,number,number]>={
  square:[.722,.759,.755,.754,.733,.704,.51],
  long:[.579,.61,.596,.578,.535,.466,.306],
  pear:[.556,.641,.717,.751,.742,.68,.443],
  taper:[.655,.743,.731,.649,.553,.441,.239],
}
export function studyHead(style:z.input<typeof faceStyle>,shape:Block,strength=1,rule:CastRule=castPolicy):FaceStyle{
 const s=faceStyle.parse(style),p=s.planes
 if(!p)throw Error('Use face planes for head design.')
 const a=masks[z.enum(headShapes).parse(shape)]
 z.number().min(0).max(1).parse(strength)
 const rate=(v:Level)=>strength*contrast[v]
 const w=rate(rule.outline),c=rate(rule.jaw),d=rate(rule.profile)
 if(!w&&!c&&!d)return s
 // Goals are absolute shape stations. Mixing a second time cannot keep
 // inflating a jaw or narrowing an eye beyond the design bounds.
 const f=(o:number,v:number,t:number,min:number,max:number)=>clamp(lerp(o,v,t),min,max)
 const original=headSurface(s).planes!
 const [vault,temple,orbit,cheek,ramus,angle,chin]=blocks[shape]
 const station=(y:number,x:number,t:number,l:number,h:number)=>f(2*original.width(original.yAt(y)),x,t,l,h)
 const widths=w||c?{
    vault:station(.316,vault,w,.39,.824),temple:station(.16,temple,w,.45,.91),
    orbit:station(.012,orbit,w,.5,.924),cheek:station(-.11,cheek,w,.456,.92),
    ramus:station(-.225,ramus,(w+c)/2,.393,.92),angle:station(-.32,angle,c,.294,.873),
    chin:station(-.43,chin,c,.136,.715),
 }:p.widths
 return faceStyle.parse({...s,jaw:f(s.jaw,a.jaw,c,.72,1.25),eye:f(s.eye,a.eye,w,.72,1.23),nose:f(s.nose,a.nose,d,.35,1.7),
   planes:{...p,widths,socketInset:f(p.socketInset,shape==='long'?.052:shape==='pear'?.039:.036,d,.012,.074),
    dome:f(p.dome,shape==='long'?.932:shape==='pear'?1.059:1.025,w,.91,1.18),
    earAdvance:f(p.earAdvance,shape==='long'?.09:.098,w,-.116,.116),temple:f(p.temple,a.temple,w,.86,1.16),cheek:f(p.cheek,a.cheek,w,.85,1.18),
    eyeSpacing:f(p.eyeSpacing,a.spacing,w,.885,1.155),eyeRise:f(p.eyeRise,a.rise,w,-.025,.025),
    eyeLevel:f(p.eyeLevel,a.level,w,-.045,.045),
    jawTurn:f(p.jawTurn,a.turn,c,.75,1.25),chinWidth:f(p.chinWidth,a.chin,c,.68,1.39),
    chinRound:f(p.chinRound,a.round,c,0,1.4),jawSweep:f(p.jawSweep,a.sweep,c,-.75,1.36),
    chinLead:f(p.chinLead,a.lead,d,-.064,.064),forehead:f(p.forehead,a.brow,d,-.045,.045),
    tipLift:f(p.tipLift,a.tip,d,-.013,.03),noseWidth:f(p.noseWidth,a.noseWidth,d,.66,1.4),
    mouthWidth:f(p.mouthWidth,a.mouth,d,.65,1.34),earHeight:f(p.earHeight,a.ear,d,.76,1.15),
    lipLine:d?'diagonal':p.lipLine,
   }})
}
// Heights in heads. Use the pelvis and rib cage as separate masses.
// The hands, shoes, clavicles and neck follow the new frame.
type Build={heads:number,shoulders:number,hips:number,build:number,neck:number,arm:number,leg:number,waist:number,cage:number}
const frames:Record<Frame,Build>={
 lean:{heads:7.88,shoulders:1.451,hips:1.274,build:.868,neck:.918,arm:.937,leg:.954,waist:.919,cage:.981},
 athletic:{heads:8.18,shoulders:1.938,hips:1.338,build:1.099,neck:1.077,arm:1.102,leg:1.054,waist:.942,cage:1.016},
 compact:{heads:5.913,shoulders:1.855,hips:1.509,build:1.161,neck:1.087,arm:1.132,leg:1.088,waist:1.081,cage:1.045},
 broad:{heads:5.107,shoulders:2.06,hips:1.855,build:1.242,neck:1.167,arm:1.11,leg:1.067,waist:1.24,cage:1.14},
}
export function studyBuild(source:z.input<typeof figureItem>,key:Frame,strength=1,rule:CastRule=castPolicy):Figure{
 const s=figureItem.parse(source),m=bodyMeasures(s.physique),b=frames[z.enum(bodyShapes).parse(key)]
 z.number().min(0).max(1).parse(strength)
 const high=contrast[rule.stature]*strength,wide=contrast[rule.girth]*strength
 if(!high&&!wide)return s
 const fit=(a:number,v:number,min:number,max:number)=>clamp(lerp(a,v,wide),min,max)
 const limb=(a:number,q:number)=>fit(a,a*q,.72,1.30)
 const next:Measures={...m,
   cage:limb(m.cage,b.cage),waist:limb(m.waist,b.waist),
   upperArm:limb(m.upperArm,b.arm),forearm:limb(m.forearm,lerp(1,b.arm,.84)),
   thigh:limb(m.thigh,b.leg),calf:limb(m.calf,lerp(1,b.leg,.8)),
   lowerRibs:limb(m.lowerRibs,lerp(1,b.waist,.7)),neck:limb(m.neck,b.neck)}
 return figureItem.parse({...s,physique:next,heads:clamp(lerp(s.heads,b.heads,high),5,9),
    build:fit(s.build,b.build,.68,1.34),shoulders:fit(s.shoulders,b.shoulders,1.1,2.45),
    hips:fit(s.hips,b.hips,.85,2.1)})
}
export function castMember(plan:ConstructionPlan,input:Cast,id?:string):ConstructionPlan{
 const {shape,frame,strength,template}=castSpec.parse(input)
 const found=plan.items.filter(q=>(q.type==='head'||q.type==='figure')&&(!id||id===q.id))
 if(found.length!==1)throw Error('Choose one head or figure by id.')
 const items=plan.items.map(q=>{
   if(q!==found[0]||!strength)return q
   if(q.type==='head'){
      if(!shape||frame||template)throw Error('For a head, choose only a head shape.')
      const {type,id,at,rotate,scale,bust,mount,neck,...face}=headItem.parse(q)
      return {...q,...studyHead(face,shape,strength)}
   }
   if(q.type!=='figure')return q
   if(q.mount||q.leftLeg?.plant||q.rightLeg?.plant||q.leftArm?.reach||q.rightArm?.reach||q.leftLeg?.reach||q.rightLeg?.reach)
     throw Error('Design the figure before mounting it or setting contact targets.')
   let s=figureItem.parse(template?{...q,physique:{template}}:q)
   if(shape){
     const {color,...face}=studyHead({...s.face,color:s.color},shape,strength)
     s.face=face
   }
   if(frame)s=studyBuild(s,frame,strength)
   return s
 })
 return {...plan,items}
}
