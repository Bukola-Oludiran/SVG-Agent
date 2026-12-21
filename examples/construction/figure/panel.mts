/** Keep vector art and annotations in the same projected frame. */
import {type V,type P} from '../../../src/construction/space'
import {type ConstructionPlan,camera} from '../../../src/construction'
import {paper,fmt,rect,line,dotAt,blue,red} from '../direction/atlas.mts'
let serial=0
export function panel(plan:ConstructionPlan,svg:string,x:number,y:number,w:number,h:number,density:number,target?:V,alpha=1) {
   const cam=camera(plan.camera),size=plan.size!,zoom=density
   const [cx,cy]=target?cam.plot(target):[0,0]
   const ax=x+w/2,ay=y+h/2
   const at=(v:V):P=>{
     const [u,t]=cam.plot(v)
     return [ax+(u-cx)*zoom,ay-(t-cy)*zoom]
   }
   const k=size/(2*density),a=(1+cx)*size/2-w*k/2,b=(1-cy)*size/2-h*k/2
   const tag='part'+(++serial)+'-'
   const art=svg.slice(svg.indexOf('<g '),svg.lastIndexOf('</svg>'))
       .replaceAll(' id="',' id="'+tag).replaceAll('url(#','url(#'+tag)
       .replaceAll('#ffffff',paper)
   const img=rect(x,y,w,h)+`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${[a,b,k*w,k*h].map(fmt).join(' ')}" overflow="hidden"><g opacity="${alpha}">${art}</g></svg>`
   const path=(v:V[],c=blue,z=2,d='',fill='none')=>line(v.map(at),c,z,fill,d)
   const mark=(p:V,c=red,r=4.8)=>dotAt(at(p),c,r)
   return {at,svg:img,path,mark}
}
