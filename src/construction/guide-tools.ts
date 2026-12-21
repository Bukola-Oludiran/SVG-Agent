import type {Part,Pen} from './board'
import {type V,clamp,distance2,add,close} from './space'

export function guideTools(p:Part){
  const arc=(q:V[],pen:Pen='bone',w=1.21)=>p.guide('rough-map',q,'forms',pen,w)
  const unit=distance2(p.plot([0,0,0]),p.cam.plot(add(p.world([0,0,0]),p.cam.right,p.size)))
  const radius=clamp(.0116*unit,.0025,.011)
  const pin=(q:V,pen:Pen='accent',k=1)=>p.dot('rough-mark',p.plot(q),'forms',pen,radius*k)
  const strip=(q:V[],shade:string,pen:Pen='bone')=>p.page('rough-map',close(q.map(p.plot)),{layer:'forms',pen,weight:1.04},shade)
  return {arc,pin,radius,strip}
}

