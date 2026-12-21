/** Place the unlit drawing and the projected rig in one coordinate frame. */
import {readFileSync} from 'node:fs'
import {join} from 'node:path'
import {constructionSchema,camera,figurePose} from '../../../src/construction'
import {type V,type P,add,mix,sample} from '../../../src/construction/space'
import {line,fmt,paper,rect,blue,red,dotAt} from '../direction/atlas.mts'
let serial=0
export function figureView(dir:string,id:string){
   const file=join(dir,id)
   const plan=constructionSchema.parse(JSON.parse(readFileSync(file+'.json','utf8')))
   const actor=plan.items[0]!
   if(actor.type!=='figure')throw Error('Expected a single articulated figure')
   const pose=figurePose(actor),n=pose.cervical!,j=pose.joints
   const cam=camera(plan.camera),size=plan.size,modelScale=size/plan.camera.span
   const src=readFileSync(file+'.svg','utf8')
   const report=JSON.parse(readFileSync(file+'.report.json','utf8')).controls[actor.id]
   const pin=(key:string)=>report[key].world as V
   const project=(q:V):P=>{
     const [x,y]=cam.plot(q)
     return [(1+x)*size/2,(1-y)*size/2]
   }
   const window=(x:number,y:number,w:number,h:number,center:V,density:number,alpha=1,fill=paper)=>{
      const k=density/modelScale
      const [u,v]=project(center)
      const left=u-.5*w/k,up=v-.5*h/k
      const tag='fig'+serial+++'-'
      const at=(q:V):P=>{
         const [a,b]=project(q)
         return [x+(a-left)*k,y+(b-up)*k]
      }
      const art=src.slice(src.indexOf('<g '),src.lastIndexOf('</svg>'))
          .replaceAll(' id="',' id="'+tag).replaceAll('url(#','url(#'+tag)
          .replaceAll('#ffffff',fill).replaceAll('#fffdf7',fill)
      const svg=rect(x,y,w,h,fill)+`<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${[left,up,w/k,h/k].map(fmt).join(' ')}" overflow="hidden"><g opacity="${alpha}">${art}</g></svg>`
      const curve=(f:(t:number)=>V,c=blue,z=2,d='',segments=46)=>line(sample(segments,t=>at(f(t))),c,z,'none',d)
      const path=(v:V[],c=blue,z=2,d='')=>line(v.map(at),c,z,'none',d)
      const mark=(v:V,c=red,r=4.9)=>dotAt(at(v),c,r)
      return {x,y,w,h,at,density,svg,curve,path,mark}
   }
   const head=(offset:V=[0,-.33,0])=>add(j.skull!,offset)
   const torso=mix(j.ribcage!,j.pelvis!,.28)
   return {cam,plan,pose,n,j,head,torso,window,pin,actor}
}
export type Study=ReturnType<typeof figureView>
export type View=ReturnType<Study['window']>
