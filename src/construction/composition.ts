/** Stage a relationship. Keep all forms and pins fixed. Turn a real
 * camera around the two centers of interest and fit the whole cast.
 * The scorer sees support points, never the evaluation raster. */
import {z} from 'zod'
import {prepareDrawing,constructionSchema,type ConstructionPlan,type PreparedPlan} from './index'
import {placement,type V,type P,type View,camera,type Camera,rad,norm,dot,sub,add,dist,clamp,distance2,lerp2} from './space'
import {figureEnvelope,sidePoint,type Envelope} from './apparent'
import {fitView} from './framing'
import {candidates,rankViews} from './staging'
import {compositionPolicy} from './composition-policy'
export const composeSpec=z.object({
 actor:placement.id.optional(),partner:placement.id,
 lead:z.enum(['left','right']).default('left'),
 margin:z.number().finite().min(.045).max(.28).default(.1),
 energy:z.number().finite().min(0).max(1).default(.72),
}).strict()
export type Composition=z.input<typeof composeSpec>
type Guide=z.output<typeof composeSpec>
export const composeWeights={
 face:{skip:[0,0],turn:[.74,.25],open:[.24,.93],clear:[1.02,.76],light:[.41,.47]},
 space:{skip:[0,0],room:[1.21,.49],gap:[.51,1],silhouette:[1.72,.04],firm:[1,1]},
 line:{skip:[0,0],hand:[.932,.29],gaze:[.36,1],both:[1.03,.87],soft:[.32,.22]},
 gesture:{skip:[0,0],feet:[.78,0],second:[.16,.491],outline:[.681,.462],spread:[1.36,.71]},
 masses:{skip:[0,0,0],read:[.52,.34,.31],angle:[.11,.91,.29],scale:[.19,.21,.86],cluster:[.923,.1,.069]},
} as const
export type CompositionRule={ [K in keyof typeof composeWeights]:keyof typeof composeWeights[K]}
export const soloView:CompositionRule={face:'skip',space:'skip',line:'skip',gesture:'skip',masses:'skip'}
type Draft={id:string;features:number[];view:View}
export function rankComposition<T extends Pick<Draft,'id'|'features'>>(rows:T[],policy:CompositionRule=compositionPolicy){
 const w=[...composeWeights.face[policy.face],...composeWeights.space[policy.space],...composeWeights.line[policy.line],...composeWeights.gesture[policy.gesture],...composeWeights.masses[policy.masses]]
 return rows.map(a=>{
    if(w.length!==a.features.length)throw Error('Check the number of composition features.')
    return {...a,score:a.features.reduce((s,x,i)=>s+x*w[i]!,0)}
 }).sort((a,b)=>b.score-a.score)
}
export function relatedItems(items:PreparedPlan['items'],id:string){
 const group=new Set([id])
 for(const item of items){
   if(('mount' in item&&item.mount&&group.has(item.mount.item))||
      (item.type==='drape'&&item.bind&&group.has(item.bind.figure)))group.add(item.id)
 }
 return group
}
const mean=(q:number[])=>q.reduce((a,b)=>a+b,0)/q.length
const bell=(x:number,w:number)=>Math.exp(-((x/w)**2))
function bounds(layer:V[]){
 const a:V=[Infinity,Infinity,Infinity],b:V=[-Infinity,-Infinity,-Infinity]
 for(const q of layer)for(let k=0;k<3;k++){
    if(q[k]!<a[k]!)a[k]=q[k]!
    if(q[k]!>b[k]!)b[k]=q[k]!
 }
 return {at:add(a,sub(b,a),.5),diameter:dist(a,b)}
}
function reduceCloud(layer:V[]){
 // Keep one point per occupied cell. Subdivide the secondary form by
 // its own diagonal so small props receive as much care as large ones.
 const {at,diameter}=bounds(layer)
 if(diameter<1e-6)throw Error('A partner needs a visible form.')
 const d=diameter/15,seen=new Set<number>()
 const points=layer.filter(p=>{
    const k=Math.floor((p[0]-at[0])/d)*1024+Math.floor((p[1]-at[1])/d)*32+Math.floor((p[2]-at[2])/d)
    if(seen.has(k))return false
    seen.add(k)
    return true
 })
 return {at,diameter,points}
}
function read(e:Envelope,other:ReturnType<typeof reduceCloud>,guide:Guide){
 const {lead}=guide,hand=sidePoint(e,lead,false),far=sidePoint(e,lead==='left'?'right':'left',false)
 const palm=lead+'Hand',head=e.skull
 const feet=[sidePoint(e,'left',true),sidePoint(e,'right',true)]
 const axis=dist(e.eye,other.at),unit=e.body.scale
 return (c:Camera)=>{
    const to=c.plot,target=to(other.at),base=to(head),eye=to(e.eye),fingers=to(hand)
    const scale=(a:V)=>c.ortho?2/c.view.span:c.lens.focal/c.depth(a)
    const r=scale(head)*unit
    const joint=e.points.map(v=>({xy:to(v.at),r:v.r*scale(v.at),group:v.region}))
    const wing=other.points.map(to)
    const facing=dot(norm(c.toEye(e.eye)),e.front)
    const rotation=Math.acos(clamp(facing,-1,1))/rad
    const turn=bell(rotation-44,32)*clamp((facing+.08)*2.72)
    const window=(p:P,skip:(group:string)=>boolean)=>{
       let best=10
       for(const pt of joint){
         if(skip(pt.group))continue
         best=Math.min(best,distance2(p,pt.xy)-pt.r)
       }
       return best/r
    }
    const around=window(eye,q=>q==='head'||q==='hair'||q==='trunk')
    const face=clamp((Math.min(around,Math.min(...wing.map(a=>distance2(a,eye)))/r-.267)+.09)/.407)
    // Check how much of the partner lands in open paper. A near miss
    // between the primary silhouettes needs a real interval at thumbnail size.
    const clearance=wing.map(x=>window(x,()=>false))
    const visible=mean(clearance.map(q=>clamp((q+.086)/.221)))
    const gap=Math.min(...clearance)
    const space=clamp((gap+.092)/.377)*bell(Math.max(0,gap-.747),1.413)
    const handRoom=window(fingers,q=>q===palm||q===lead+'Arm')
    const readHand=clamp((handRoom+.024)/.608)*clamp((Math.min(...wing.map(a=>distance2(a,fingers)))/r-.14)/.49)
    // Follow an imagined line of sight from the face towards the prop.
    const trace=[.18,.33,.5,.67,.81].map(t=>clamp((window(lerp2(eye,target,t),g=>g==='head'||g==='hair'||g===palm)+.092)/.364))
    const gaze=mean(trace)*clamp(distance2(eye,target)/(.62*axis*scale(e.eye)))
    const link=bell(distance2(eye,target)-.87,.52)*.47+
       .53*clamp((distance2(base,to(e.core))/r-1.237)/1.053)
    const slope=(a:P,b:P)=>Math.abs((a[0]-b[0])*(a[1]-b[1])*2)/(distance2(a,b)**2+.00001)
    const angle=.32*slope(target,eye)+.38*slope(to(e.core),fingers)+.30*clamp(distance2(to(feet[0]!),to(feet[1]!))/(1.375*r))
    const breadth=Math.max(...wing.map(q=>q[0]))-Math.min(...wing.map(q=>q[0]))
    const prominence=bell(breadth/Math.max(r,.001)-Math.min(2.46,other.diameter/unit*.661),1.132)*
       (.54+.46*clamp((distance2(to(far),to(e.chest))/r-.46)/.952))
    const ends=feet.map((v,i)=>{
       const leg=i===0?'left':'right'
       const q=window(to(v),g=>g===leg+'Shin'||g===leg+'Foot')
       return clamp((q+.096)/.594)
    })
    const footSpace=mean(ends)*clamp(distance2(to(feet[0]!),to(feet[1]!))/(1.451*r))
    const opposite=lead==='left'?'right':'left'
    const resting=window(to(far),g=>g===opposite+'Arm'||g===opposite+'Hand')
    const otherArm=clamp((resting+.124)/.589)
    return [turn,face,visible,space,readHand,gaze,footSpace,otherArm,link,angle,prominence]
 }
}
export function compositionDrafts(input:ConstructionPlan,request:Composition){
 const plan=constructionSchema.parse(input),guide=composeSpec.parse(request)
 if(plan.sheet)throw Error('Compose a single drawing before making a sheet.')
 const found=plan.items.filter(q=>q.type==='figure'&&(!guide.actor||q.id===guide.actor))
 if(found.length!==1||found[0]?.type!=='figure')throw Error('Identify one lead figure by id.')
 const s=found[0],e=figureEnvelope(s),selected=relatedItems(plan.items,guide.partner)
 if(guide.partner===s.id||!plan.items.some(q=>q.id===guide.partner))throw Error('Choose another item as the partner.')
 const cloud:V[]=[],parts=new Map<string,V[]>()
 const layers=Array.from(new Set([...plan.layers,'ink' as const]))
 prepareDrawing({...input,camera:{...input.camera,projection:'orthographic',span:20},layers},cloud,undefined,undefined,parts)
 const other=reduceCloud(Array.from(selected).flatMap(id=>parts.get(id)??[]))
 if(dist(e.eye,other.at)<1e-5)throw Error('Separate the secondary form from the eyes.')
 const score=read(e,other,guide)
 const rows:Draft[]=[]
 const offer=(id:string,raw:ConstructionPlan['camera'])=>{
   const view=fitView(camera(raw),cloud,guide.margin)
   rows.push({id,features:score(camera(view)),view})
 }
 // The exact single-subject choice is also available. A zero-change
 // rule selects it by stable tie order, including its original lens.
 const {azimuth,elevation}=rankViews(candidates(s))[0]!
 offer('solo',{...input.camera,azimuth,elevation})
 const aim=sub(other.at,e.eye)
 const bearing=Math.atan2(aim[0],aim[2])/rad
 const pitch=Math.asin(clamp(e.front[1],-1,1))/rad
 for (const side of [-1,1])for(const [j,a] of [29,46,62,79].entries()){
   for(const [k,h] of [-21,4,26].entries()){
      const tilt=clamp(h+.311*pitch,-41,44)
      const roll=guide.energy*side*(k===1?0:k===0?-7:8)
      const fov=28+guide.energy*(j===1||j===2?19:8)
      offer([side,a,h].join('/'),{projection:'perspective',azimuth:bearing+a*side,elevation:tilt,roll,fov})
   }
 }
 return {rows,actor:s.id,group:Array.from(selected),guide}
}
export function composeDrawing(input:ConstructionPlan,request:Composition,rule:CompositionRule=compositionPolicy){
 const {rows,actor,group,guide}=compositionDrafts(input,request)
 const ranked=rankComposition(rows,rule),best=ranked[0]!
 return {plan:{...input,camera:best.view},best,ranked,actor,group,guide,rule}
}
