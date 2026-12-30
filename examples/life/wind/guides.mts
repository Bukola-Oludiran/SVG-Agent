/** Overdubbing the structure pass is optional. All points below are
 * reprojected from the solved skeleton and the actual support patches. */
import {type V,type Camera,group,xy,stroke,round,oval,add,Y} from './ink.mts'
import type {Acting} from './score.mts'
import {keyTip} from '../../../src/construction/handoff/key.ts'
const cool='#077f8b',warm='#cf3a20',violet='#855487',cream='#fff5db'
export function guides(q:Acting,v:Camera,macro:boolean){
  const w=macro?.391:1.157
  const line=(p:V[],color:string,a=1,width=w)=>stroke('M'+p.map(k=>xy(v.pt(k))).join('L'),color,width,a)
  const dot=(p:V,r:number,c:string)=>round(...v.pt(p),r*w,c,cream,.61*w)
  const patch=(p:V,r:number,c:string)=>{
    const [x,y]=v.pt(p)
    return oval(x,y,13,3.7,cream,.81)+oval(x,y,11,2.37,c,.94)+dot(p,1.56+3.04*r,c)
  }
  const {grip:g,stance,support}=q
  let s=''
  if(!macro){
    s+=line([q.v.pelvis,q.v.get('waist'),q.v.get('chest'),q.v.get('neck'),q.v.get('top')],violet,.959,1.861*w)
    s+=line([q.left.chain.a,q.right.chain.a],violet,.844)
    s+=line([q.v.limb('left','Leg').a,q.v.limb('right','Leg').a],violet,.844)
    s+=line([support.mass,[support.mass[0],0,support.mass[2]]],violet,.69)
      +dot(support.mass,5,violet)+dot(support.center,3.83,warm)
  }
  for(const side of ['left','right'] as const){
    const seat=g[side],{a,b,c}=q[side].chain,tint=side==='left'?cool:warm
    if(!macro){
      const leg=q.v.limb(side,'Leg'),f=stance.feet[side]
      s+=line([a,b,c],tint,.93,1.65*w)+line([leg.a,leg.b,leg.c,f.toe,f.heel,leg.c],tint,.93,1.59*w)
        +[a,b,c,leg.a,leg.b,leg.c].map(k=>dot(k,3,tint)).join('')
      for(const joint of ['toe','heel'] as const){
        const amount=support[side][joint]
        if(amount>0)s+=patch(f[joint],amount,tint)
      }
    }
    for(const d of seat.joints){
      s+=line([seat.wrist,...d.points],tint,.924,w*.73)
        +d.points.map(p=>dot(p,1.61,tint)).join('')
    }
    for(const contact of seat.contacts){
      const at=g.at(contact.point)
      const normal=add(g.at(add(contact.point,contact.normal,.136)),Y,.002)
      s+=line([at,normal],tint,.967,w*1.36)+dot(at,2.74+contact.load*1.731,tint)
    }
  }
  s+=line([g.at([-.59,0,0]),g.at([keyTip,0,0])],violet,.925)
    +dot(g.at([keyTip,0,0]),2.93,violet)+dot(g.mass,2.91,violet)
  return group('construction-and-support',s)
}
