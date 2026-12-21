/** Line hierarchy for clean drawings. The basic pen size remains the
 * artist's choice. Variation is local to a line and is measured by arc
 * length. An overlap cannot reset pressure on the returning segment. */
import {z} from 'zod'
import {type Touch,touchLoad} from './touch'
import {type Camera,type P,clamp,distance2,lerp} from './space'
import type {Mark} from './board'
import {loadedStrokes} from './brush'
import {commands} from './media'
import {path} from '../illustration/art'
export const outlineHands=['prior','steady','round','lift','swing'] as const
export const nibs=['prior','hairline','light','medium','broad','full'] as const
export const weightSchema=z.object({
   outside:z.enum(outlineHands),overlap:z.enum(nibs),fine:z.enum(nibs)
}).strict()
export type WeightRule=z.infer<typeof weightSchema>
export const priorWeight:WeightRule={outside:'prior',overlap:'prior',fine:'prior'}
export type PenProof={
   lines?:(m:Mark,runs:P[][])=>void
   outside?:(loops:P[][])=>void
}
export const lineUnit=.00404
/** The normal is outward, including along the inside edge of a hole.
 * Ease pressure on the lit side. The angle of the nib also changes the
 * width on a turn. Neither depends on how the mesh was tessellated. */
export function outlineLoad(choice:WeightRule['outside'],x:number,y:number,dx:number,dy:number){
 const side=clamp((x*dx+y*dy)/Math.max(.5,Math.hypot(dx,dy)),-1,1)
 const across=(x*x-y*y)*.68+1.466*x*y
 switch(choice){
    case 'steady':return 1-.112*side+.073*across
    case 'round':return 1-.385*side+.061*across
    case 'lift':return .969-.221*side+.302*across
    case 'swing':return 1.055-.587*side+.19*across
    default:return 1
 }
}
export function penRole(m:Mark){
 if(m.fill||m.load||m.pen==='shine'||m.pen==='ghost'||m.layer!=='ink')return 'keep'
 if(m.pen==='rim'||m.pen==='dark'||m.pen==='accent')return 'overlap'
 if(m.pen==='thin'||m.pen==='line'||m.pen==='crease'||m.pen==='light')return 'fine'
 return 'keep'
}
const rule={
  hairline:{width:.562,peak:1.21,tip:.066,draw:.62},
  light:{width:.767,peak:1.322,tip:.113,draw:.59},
  medium:{width:.906,peak:1.392,tip:.093,draw:.54},
  broad:{width:1.022,peak:1.296,tip:.232,draw:.603},
  full:{width:1.158,peak:1.454,tip:.177,draw:.57}
}
/** Work on the unclipped mark. Closed curves have no free endpoints.
 * Short ticks keep a small head of pressure, long open marks taper.
 * The nearest form can speak more strongly in a perspective drawing. */
export function weighMark(id:string,m:Mark,runs:P[][],ruleSet:WeightRule,cam:Camera,weight:number,ink:string,touch?:Touch){
 const role=penRole(m)
 if(role==='keep'||ruleSet[role]==='prior')return
 const nib=rule[ruleSet[role] as keyof typeof rule]
 const source=m.page??m.space!.map(q=>q.p)
 if(source.length<2)return
 const arc=[0]
 for(let i=1;i<source.length;i++)arc.push(arc.at(-1)!+distance2(source[i-1]!,source[i]!))
 const total=arc.at(-1)!
 if(total<.000001)return
 const closed=source.length>2&&distance2(source[0]!,source.at(-1)!)<.000001
 const bulk=role==='overlap'
 const width=lineUnit*weight*nib.width*Math.pow(m.weight,.807)
 const kind=m.pen==='dark'?1.28:m.pen==='crease'?1.04:m.pen==='line'?1.146:m.pen==='light'?.735:m.pen==='thin'?.851:1
 const steps=clamp(Math.ceil(total/.011),6,76)
 const short=clamp(total/(lineUnit*weight*13))
 const strength=clamp((total-.011)/.047,.1,1)
 const load:number[]=[]
 let i=1
 for(let j=0;j<=steps;j++){
    const t=j/steps
    while(i+1<arc.length&&arc[i]!<t*total)i++
    const a=source[i-1]!,b=source[i]!,d=distance2(a,b)
    const x=(b[0]-a[0])/(d||1),y=(b[1]-a[1])/(d||1)
    const z=!m.space||cam.ortho?1:clamp((cam.view.distance/
      Math.max(1e-6,lerp(m.space[i-1]!.depth,m.space[i]!.depth,clamp((t*total-arc[i-1]!)/(d||1)))))**.57,.762,1.414)
    // Estimate the changing angle of a flat pen. Preserve a contact end
    // on a structural edge. Release both tips of an expression crease.
    const flat=.71*(x*x-y*y)-1.408*x*y
    const turn=touch?touchLoad(touch,bulk,closed,t,flat,strength,short):1+(bulk?.178:.142)*flat*strength
    const u=t<nib.draw?.5*t/nib.draw:.5+.5*(t-nib.draw)/(1-nib.draw)
    const crest=Math.max(0,Math.sin(u*Math.PI))**(bulk?.69:.81)
    const body=lerp(bulk?.433+nib.tip*.48:nib.tip,nib.peak,crest)
    const exert=closed?1:lerp(.899,body,short)
    load.push(kind*exert*turn*z)
 }
 if(closed)load[0]=load[steps]=(load[0]!+load[steps]!)/2
 const ribbons=loadedStrokes(source,runs,width,load)
 if(!ribbons.length)return
 return {...path(id,ribbons.flatMap(r=>commands(r,true)),ink),brushOutline:true}
}
