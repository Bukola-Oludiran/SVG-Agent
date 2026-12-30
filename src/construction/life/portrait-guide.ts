/** Transparent construction over a finished drawing. All landmarks
 * share its head registration. The ear, mastoid and mandibular hinge
 * are separate points on the constructed head. */
import type {Stage} from './model'
import {headSurface,faceStyle} from '../head'
import {jawModel} from '../jaw'
import {type V,add,mix,sample,clamp} from '../space'
import type {ConstructionPlan} from '../index'
import {tools,group} from './ink'
import {neckSurface} from './neck'
import type {portraitSeat} from './neck-portrait'
import {neckShell} from './neck-art'
import {projectSurface} from './contour'
export function portraitGuide(v:Stage,detail:{seat:ReturnType<typeof portraitSeat>,plan:ConstructionPlan}){
  const s=faceStyle.strip().parse(detail.plan.items[0])
  const f=headSurface(s).planes
  if(!f)throw Error('Missing portrait planes')
  const j=jawModel(f,s)
  const p=detail.seat.point
  const left=v.depth(v.head.x)>=0,near=left?j.left:j.right
  const g=tools({...v,job:{...v.job,stroke:1,pass:'ink'}})
  const {pt}=v
  const plot=(a:V)=>pt(p(a))
  const n=neckSurface(v)
  const skin=neckShell(v,true,s.planes?.character?.underChin)
  const rim=projectSurface(v,skin,.36).path(undefined,3,1.37)
  const teal='#087576',dark='#173550',tint='#65a6aa',bone='#fffaf0',red='#c44528'
  const {line,area,path,dot:disc}=g
  const marks=n.chain.map(pt)
  const mast=plot(near.mastoid),socket=plot(near.fixed),canal=plot(near.canal)
  const z:V=p(near.mastoid),foot=n.landmarks.notch
  const mid=add(mix(z,foot,.49),n.chest.z,.066)
  const sternum=pt(foot),clav=pt(v.get(left?'leftCollar':'rightCollar'))
  const fitted=v.job.neck==='fitted'
  let a=fitted?group('neck-volume',path(rim,'#bbd9d5',.62,teal),'opacity=".56"'):''
  // Cross-contours describe the actual cranium, including the underside.
  const longitude=(u:number)=>sample(54,t=>plot(f.cranium(u,f.yAt(-.428+t*.909))))
  const latitude=(y:number)=>sample(70,t=>plot(f.cranium(t,f.yAt(y))))
  for(const u of [0,.25,.5,.75])a+=line(longitude(u),.423,tint)
  for(const y of [.266,.021,-.15])a+=line(latitude(y),.424,tint)
  const run=sample(40,t=>plot(f.occiput.circle(clamp(.18+t*.8))))
  a+=line(run,.898,teal)
  const flange=[...near.lowerRun,...near.topRun.slice().reverse()].map(plot)
  a+=group('jaw-plane',area(flange,'#b6ccda',.68,.37,dark),'opacity=".76"')
  a+=line(near.lowerRun.map(plot),1.24,dark,.58)
  a+=line([plot(near.chin),plot(f.motor.seat),plot(f.motor.face)],.92,dark,.63)
  a+=line(near.temple.map(plot),.79,dark)
  if(!fitted)return group('portrait-construction',a)
  a+=line([pt(n.chain[3]!),mast,canal,socket],.66,teal,0)
  const muscle=[mast,pt(mix(z,mid)),pt(mid),pt(mix(mid,foot)),sternum]
  a+=line(muscle,3.3,bone)+line(muscle,1.48,teal)
  a+=g.brush([mast,pt(mid),clav],1.32,teal)
  const [x,y]=mast,d=2.55
  a+=area([[x-d,y],[x,y-d],[x+d,y],[x,y+d]],teal,.72,0,bone)
  a+=disc(sternum,1.92,teal,.71,1.92,0,bone)+disc(canal,1.26,tint,.56,1.26,0,bone)
  a+=disc(socket,2.25,bone,1.14,2.25,0,dark)
  const column=[pt(mix(v.get('chest'),n.chain[0]!,.62)),...marks]
  a+=line(column,3.13,bone,.67)+line(column,1.41,red,.67)
  for(const u of marks.slice(0,3))a+=disc(u,1.973,bone,.94,1.973,0,red)
  const seat=marks[3]!
  a+=disc(seat,3.386,red,.83,3.386,0,bone)+disc(seat,1.19,bone)
  return group('neck-chain',group('portrait-construction',a))
}
