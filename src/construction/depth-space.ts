/** Protect the rest of the gesture after the depth pass. A boot may
 * hit the target width while covering the entire rib cage. Sample
 * openings around the near outline and along the body independently. */
import {z} from 'zod'
import {type Figure} from './pose'
import {type Approach,approachSchema} from './advance'
import {type DepthDraft,lensCandidates,rankLenses,ordinaryLens} from './near'
import {across,figureEnvelope,sidePoint} from './apparent'
import {type P,camera,clamp,lerp2,distance2,range,tau,dot,norm} from './space'
import {spacePolicy} from './depth-space-policy'
export const openingRules={
 keep:{first:[1,0],width:[.48,.64],firm:[.9,.35],light:[.46,.12]},
 torso:{skip:[0,0],lift:[.33,.19],body:[.85,.14],edge:[.12,.57],keep:[1.21,.78]},
 limbs:{skip:[0,0],ends:[.45,.12],windows:[.18,.52],spread:[.53,.58]},
 view:{skip:[0,0],turn:[.21,0],lens:[0,.28],balanced:[.17,.24]},
} as const
export type OpeningRule={ [K in keyof typeof openingRules]:keyof typeof openingRules[K]}
export const lensOnly:OpeningRule={keep:'first',torso:'skip',limbs:'skip',view:'skip'}
export function rankOpenings<T extends DepthDraft>(rows:T[],rule:OpeningRule=spacePolicy){
 const w=[...openingRules.keep[rule.keep],...openingRules.torso[rule.torso],...openingRules.limbs[rule.limbs],...openingRules.view[rule.view]]
 return rows.map(q=>{
    if(q.features.length!==w.length)throw Error('Missing opening measurements')
    return {...q,score:q.features.reduce((a,x,i)=>a+x*w[i]!,0)}
 }).sort((a,b)=>b.score-a.score)
}
const directions=range(12,i=>[Math.cos(i*tau/12),Math.sin(i*tau/12)] as P)
export function openingDrafts(s:Figure,input:Approach){
 const q=approachSchema.parse(input),result=lensCandidates(s,input)
 const choices=rankLenses(result.rows,q.force===0?ordinaryLens:undefined)
 const e=figureEnvelope(s),far=q.lead==='left'?'right':'left'
 const palm=q.focus==='fist'||q.focus==='palm',tip=q.focus==='sole',dive=q.focus==='head'
 const ends=[sidePoint(e,far,false),sidePoint(e,far,true),sidePoint(e,q.lead,!palm)]
 const keep=(v:string)=>palm?!v.startsWith(q.lead+'Hand')&&!v.startsWith(q.lead+'Arm'):
    tip||q.focus==='knee'?!v.startsWith(q.lead+'Foot')&&!v.startsWith(q.lead+'Shin')&&(q.focus!=='knee'||!v.startsWith(q.lead+'Thigh')):v!=='head'&&v!=='hair'
 const field=e.points.filter(v=>keep(v.region))
 const rows=choices.map(({features,score,...item})=>{
   const c=camera(item.view)
   const center=c.plot(result.near),head=c.plot(e.skull)
   const unit=across(c,e.skull,s.scale)
   const width=dive?.452*unit:.391*unit*item.size
   const blockers=field.map(b=>({p:c.plot(b.at),r:across(c,b.at,b.r)}))
   const rim=directions.map(([a,b])=>{
      const v:P=[center[0]+width*a,center[1]+width*b]
      let gap=1
      for(const {p,r} of blockers)gap=Math.min(gap,(distance2(p,v)-r)/(.254*unit))
      return clamp(gap+.35)
   })
   const trunk=range(9,i=>lerp2(c.plot(e.core),c.plot(e.chest),i/8))
   const air=trunk.map(v=>clamp((distance2(v,center)-.76*width)/(.84*unit)))
   const exits=ends.map((v,i)=>{
      const p=c.plot(v)
      return clamp(Math.min(distance2(p,center)-width,distance2(p,head)-.31*unit,
        ...trunk.map(b=>distance2(p,b)-.318*unit),...ends.filter((_,j)=>j!==i).map(u=>distance2(p,c.plot(u))))/(.569*unit))
   })
   const mean=(v:number[])=>v.reduce((a,b)=>a+b,0)/v.length
   const length=distance2(head,c.plot(e.core))/unit
   const room=dive?clamp(length/1.66):clamp(length/2.71)
   const facing=dot(e.front,norm(c.toEye(e.skull)))
   const turn=clamp(1-Math.abs(facing-.768)/.512)
   const ease=clamp((106-c.view.fov)/25)
   return {...item,first:score,features:[score,features[0]!,mean(air),mean(rim),mean(exits),room,turn,ease]}
 })
 return {...result,rows}
}
export const viewPass=z.enum(['normal','depth','clear'])
export function directDepth(s:Figure,input:Approach,rule:OpeningRule=spacePolicy){
 const {rows}=openingDrafts(s,input)
 const ranked=rankOpenings(rows,input.force===0?lensOnly:rule)
 return {best:ranked[0]!,alternatives:ranked.slice(1,6),policy:rule,considered:rows.length}
}
