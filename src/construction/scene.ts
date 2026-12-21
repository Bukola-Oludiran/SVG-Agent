/** A final physical check after camera selection. Check BOTH hands
 * against the partner, including the hand that did not lead. Never
 * enforce an open interval when the subject is an intended contact. */
import {z} from 'zod'
import {prepareDrawing,type ConstructionPlan} from './index'
import {composeSpec} from './composition'
import {exchangeDrafts,rankExchange,reframe,paired} from './exchange'
import {figureEnvelope} from './apparent'
import {figureItem} from './pose'
import {camera,type V,type P,distance2,norm,dot} from './space'
// Composition also imports the public construction entry point. Resolve
// its schema only when parsing, so direct ESM imports work in either order.
export function sceneOptions(){return composeSpec.extend({
  framing:z.enum(['whole','close']).default('whole'),
  interaction:z.enum(['open','touch','rank']).default('open'),
  pick:z.string().min(1).max(48).optional(),
})}
export const sceneSpec=z.lazy(sceneOptions)
export type SceneRequest=z.input<typeof sceneSpec>
export function directScene(plan:ConstructionPlan,input:SceneRequest){
 const {framing,interaction,pick,...spec}=sceneSpec.parse(input)
 const {rows,group,actor,guide,focus}=exchangeDrafts(plan,spec)
 const ranking=rankExchange(rows,interaction==='touch'?paired:undefined)
 const e=figureEnvelope(figureItem.parse(plan.items.find(q=>q.id===actor)))
 const hands=e.points.filter(q=>q.region.endsWith('Hand'))
 const partner=new Map<string,V[]>()
 if(interaction==='open'){
    prepareDrawing({...plan,layers:['ink'],camera:{projection:'orthographic',span:24}},[],undefined,undefined,partner)
 }
 const cloud=group.flatMap(key=>partner.get(key)??[])
 const ranked=ranking.map(row=>{
   const c=camera(row.view)
   const front=dot(norm(c.toEye(e.eye)),e.front)>.18
   let clearFace=true
   // Reject a tiny sliver between fingertip and wing. Use the minimum
   // screen distance over the projected support points of both hands.
   let gap=Infinity
   if(cloud.length){
     const circles=hands.map(h=>({at:c.plot(h.at),r:h.r*(c.ortho?2/c.view.span:c.lens.focal/c.depth(h.at))}))
     const unit=e.body.scale*(c.ortho?2/c.view.span:c.lens.focal/c.depth(e.skull))
     const mask=[e.eye,e.m.point(e.p.head.point([0,-.283,.356])),e.m.point(e.p.head.point([0,-.119,.39]))].map(c.plot)
     clearFace=circles.every(a=>mask.every(p=>distance2(a.at,p)>a.r+.324*unit))
     const box=(k:0|1)=>[Math.min(...circles.map(q=>q.at[k]-q.r)),Math.max(...circles.map(q=>q.at[k]+q.r))] as const
     const [l,r]=box(0),[b,t]=box(1)
     const measure=(q:P)=>{
        if(q[0]<l-.27||q[0]>r+.27||q[1]<b-.27||q[1]>t+.27)return
        for(const h of circles){
          if(Math.abs(h.at[0]-q[0])>h.r+gap||Math.abs(h.at[1]-q[1])>h.r+gap)continue
          gap=Math.min(gap,distance2(h.at,q)-h.r)
        }
     }
     for(const v of cloud)measure(c.plot(v))
   }
   const interval=cloud.length?Math.min(.27,gap):null
   const open=interval===null||interval>.023
   const legs=framing==='close'||row.features[3]!>.253
   return {...row,interval,faces:front&&clearFace,open,legs}
 })
 const requested=pick?ranked.find(r=>r.id===pick):undefined
 if(pick&&!requested)throw Error('Pick a view from this shot list.')
 const clear=(r:typeof ranked[number])=>r.faces&&r.open
 const automatic=interaction==='open'?
     ranked.find(clear)??ranked.find(r=>r.faces)??ranked[0]!:ranked[0]!
 const best=requested??automatic
 const view=framing==='close'?reframe(best.view,focus,spec.margin):best.view
 const checks=[...(!best.open?['Check the space by the hand.']:[]),
    ...(!best.faces?['Check whether the face should turn toward the viewer.']:[]),
    ...(!best.legs?['Check both feet in silhouette.']:[])]
 return {plan:{...plan,camera:view},best,ranked,actor,group,guide,checks}
}
