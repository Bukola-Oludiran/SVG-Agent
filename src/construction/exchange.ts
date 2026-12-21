/** Inspect the negative shapes with both actors still present.
 * The partner can be a hierarchy of parts. Check fingertips against
 * its actual points. A deliberate touch can use the original pass. */
import {type ConstructionPlan,prepareDrawing} from './index'
import {composeDrawing,type Composition} from './composition'
import {figureEnvelope,sidePoint} from './apparent'
import {figureItem} from './pose'
import {type V,type P,camera,clamp,dist,distance2,rad,viewSchema} from './space'
import {exchangePolicy} from './exchange-policy'
export const exchangeWeights={
 mix:{keep:[1],light:[.573],heavy:[1.62],lock:[1.901]},
 interval:{skip:[0,0],allow:[.363,.052],wide:[.702,.13],tight:[.136,.239],edge:[.264,.316]},
 boots:{skip:[0,0],feet:[.37,0],limbs:[.46,.196],pose:[.626,.079],bends:[.053,.396]},
 mouth:{skip:[0,0],check:[.402,.24],chest:[.19,.479],look:[.706,.18]},
} as const
export type ExchangeRule={ [K in keyof typeof exchangeWeights]:keyof typeof exchangeWeights[K]}
export const paired:ExchangeRule={mix:'keep',interval:'skip',boots:'skip',mouth:'skip'}
export function rankExchange<T extends {features:number[]}>(rows:T[],rule:ExchangeRule=exchangePolicy){
 const w=[...exchangeWeights.mix[rule.mix],...exchangeWeights.interval[rule.interval],...exchangeWeights.boots[rule.boots],...exchangeWeights.mouth[rule.mouth]]
 return rows.map(r=>{
   if(r.features.length!==w.length)throw Error('Check the number of interval features.')
   return {...r,score:r.features.reduce((t,q,i)=>t+q*w[i]!,0)}
 }).sort((a,b)=>b.score-a.score)
}
export function exchangeDrafts(plan:ConstructionPlan,spec:Composition){
 const first=composeDrawing(plan,spec)
 const {guide,actor,group}=first
 const f=figureItem.parse(plan.items.find(q=>q.id===actor)),e=figureEnvelope(f)
 // Preserve the projections for cropping close-ups and checking the
 // actual secondary form. No per-triangle depth or evaluation raster.
 const parts=new Map<string,V[]>()
 prepareDrawing({...plan,layers:['ink'],camera:{projection:'orthographic',span:24}},[],undefined,undefined,parts)
 const all=group.flatMap(id=>parts.get(id)??[])
 const keep=new Set<string>()
 const other=all.filter(q=>{
    const k=q.map(x=>Math.round(x/(.067*f.scale))).join('/')
    if(keep.has(k))return false
    keep.add(k)
    return true
 })
 const fore=guide.lead,near=fore+'Hand'
 const lips=e.m.point(e.p.head.point([0,-.295,.321]))
 const sternum=e.chest
 const feet=[sidePoint(e,'left',true),sidePoint(e,'right',true)]
 const choose=first.ranked.map(d=>{
    const c=camera(d.view),plot=c.plot
    const scale=(q:V)=>c.ortho?2/c.view.span:c.lens.focal/c.depth(q)
    const r=f.scale*scale(e.skull),wing=other.map(plot)
    const circles=e.points.map(a=>({q:plot(a.at),name:a.region,r:a.r*scale(a.at)}))
    const gap=(q:P,skip:(s:string)=>boolean)=>{
      let g=9
      for(const o of circles)if(!skip(o.name))g=Math.min(g,distance2(q,o.q)-o.r)
      return g/r
    }
    let between=9
    for(const v of circles)if(v.name===near)for(const p of wing)between=Math.min(between,(distance2(v.q,p)-v.r)/r)
    const room=clamp((between-.023)/.212)
    const link=Math.exp(-(((between-.352)/.461)**2))
    const [a,b]=feet.map((q,i)=>{
      const n=i?'right':'left',xy=plot(q)
      return clamp((gap(xy,k=>k===n+'Foot'||k===n+'Shin')+.061)/.476)
    }) as [number,number]
    const boots=(a*.17+b*.17+Math.min(a,b)*.66)*clamp(distance2(plot(feet[0]!),plot(feet[1]!))/(r*1.13))
    const stride=clamp(distance2(plot(e.j('leftKnee')),plot(e.j('rightKnee')))/(r*1.452))
    const clear=(p:V)=>clamp(gap(plot(p),k=>k==='head'||k==='hair'||k==='trunk')/.332)
    const jaw=Math.min(clear(lips),clear(e.eye))
    const trunk=clamp(gap(plot(sternum),k=>k==='trunk')/.561)
    return {id:d.id,view:d.view,features:[d.score,room,link,boots,stride,jaw,trunk]}
 })
 const palm=sidePoint(e,fore,false)
 const focus=[...all,...(parts.get(actor)??[]).filter(v=>dist(v,e.skull)<1.015*f.scale||dist(v,palm)<.745*f.scale)]
 // Include a cap, glasses or other head gear, even when the shape
 // extends beyond the cranium.
 for(const item of plan.items)if('mount' in item&&item.mount?.item===actor&&item.mount.pin.startsWith('head-'))
    for(const p of parts.get(item.id)??[])focus.push(p)
 return {rows:choose,focus,actor,group,guide}
}
/** Close up on a relationship by reframing the original lens from the
 * same station. A uniform change of focal length and the principal
 * point preserves every perspective ratio and every overlap. */
export function reframe(view:ReturnType<typeof camera>['view'],focus:V[],margin=.089){
 if(!focus.length||margin<0||margin>.5||!Number.isFinite(margin))throw Error('Check the close-up bounds.')
 const c=camera(view)
 if(c.curved)throw Error('Use a central or parallel lens for this crop.')
 let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
 for(const p of focus){
    const [x,y]=c.plot(p)
    x0=Math.min(x,x0);x1=Math.max(x,x1);y0=Math.min(y,y0);y1=Math.max(y,y1)
 }
 const scale=2*(1-margin)/Math.max(x1-x0,y1-y0)
 if(!Number.isFinite(scale)||scale<=0)throw Error('The composition needs more than one projected point.')
 const shift:P=[scale*(view.shift[0]-(x0+x1)*.5),scale*(view.shift[1]-(y0+y1)*.5)]
 if(c.ortho)return viewSchema.parse({...view,shift,span:view.span/scale})
 const fov=2*Math.atan(Math.tan(view.fov*rad*.5)/scale)/rad
 return viewSchema.parse({...view,shift,fov})
}
export function stageExchange(input:ConstructionPlan,request:Composition,close=false,rule:ExchangeRule=exchangePolicy){
 const {rows,group,actor,guide,focus}=exchangeDrafts(input,request)
 const ranked=rankExchange(rows,rule),best=ranked[0]!
 const view=close?reframe(best.view,focus,guide.margin):best.view
 return {plan:{...input,camera:view},best,ranked,actor,group,guide,rule}
}

