import {type Turning,turning,wall} from '../../../src/construction/clockwork/round.ts'
import {type P,rad,range,tau} from '../../../src/construction/space.ts'
import {rotate,navy,group,path,repeat,rim,round,glint,poly,mask,loop} from '../station/style.mts'
import {wheel,pin} from '../wind/metal.mts'
import {ease} from '../station/company.mts'
import {casing} from './barrel.mts'
import {clockSize as body} from './shot-depth.mts'

type Gear={r:number,count:number,spokes:number,angle:number,z:number,fill:string,at:P}

function tooth(v:Turning,g:Gear,i:number){
  const h=tau/g.count,a=h*i+rad*g.angle-Math.PI*.5
  const r=g.r,root=r*(1-3.2/g.count)
  const segment=(s:P,e:P,metal:string)=>{
    const start=(z:number)=>v.circle(s[0],a+s[1]*h,z)
    const end=(z:number)=>v.circle(e[0],a+e[1]*h,z)
    const [x,y]=start(0),[u,w]=end(0),[b,c]=start(1)
    if((u-x)*(c-y)-(w-y)*(b-x)<=0)return ''
    return poly([start(-13),end(-13),end(13),start(13)],metal,navy,1.24*v.scale)
  }
  const left:P=[r,.242],right:P=[r,.658]
  const sides=segment([root,.148],left,'@copper')+segment(right,[root,.757],'@copper')
  return sides+segment(left,right,'@warmStrip')
}

function cuts(v:Turning,g:Gear){
  if(v.level)return ''
  const root=g.r*(1-3.2/g.count)
  const inside=path(wall(v,{r:root*.83,lo:-13,hi:13},true),'@iron',navy,1.7*v.scale)
  const barrel=path(wall(v,{r:root,lo:-13,hi:13}),'@rafter',navy,2*v.scale)
  const teeth=repeat(g.count,i=>tooth(v,g,i))
  return group('pinion-wall',inside+barrel+teeth)
}

function pinion(v:Turning,g:Gear){
  const [u,w]=g.at
  const camera=turning(([x,y,z])=>v.project([u+x,w+y,g.z+z]))
  const disc=wheel(g.r,g.count,g.spokes,g.angle,g.fill,navy,4.4)
  return cuts(camera,g)+(camera.edge?'':group('pinion',disc,camera.matrix(camera.front?13:-13)))
}

function mounts(t:number){
  const advance=18*ease(t,886,927)
  return range(4,i=>{
    const at=([x,y]:P):P=>{
      const c=Math.cos(i*Math.PI/2),s=Math.sin(i*Math.PI/2)
      return [x*c-y*s,x*s+y*c]
    }
    return [{r:138,count:29,spokes:7,angle:t*.24+advance,z:-62,fill:'@brass',at:at([-636,92])},
      {r:192,count:41,spokes:9,angle:-t*.17-advance*.707,z:-119,fill:'@lacquer',at:at([-729,-207])}]
  }).flat()
}

/** Subtract the cylinder between a fitting and the camera. The visible
 * outline joins the near arc at the fitting to the far arc of the lid.
 * Cutting each plate lets part of a wheel pass behind the drum. */
function outside(v:Turning,z:number){
  const arc=(a:number,at:number)=>range(81,i=>v.circle(body.r,v.centre+a+Math.PI*i/80,at))
  const far=v.front?body.hi:body.lo
  const cut=loop([...arc(-Math.PI/2,z),...arc(Math.PI/2,far)])
  const [cx,cy]=v.project([0,0,z])
  const k=v.scale*1460
  const frame:P[]=[[cx-k,cy-k],[cx+k,cy-k],[cx+k,cy+k],[cx-k,cy+k]]
  return loop(v.front?frame.reverse():frame)+cut
}

function fitted(v:Turning,g:Gear,index:number){
  const offset=g.at[0]*Math.cos(v.centre)+g.at[1]*Math.sin(v.centre)
  const sign=v.front?1:-1
  const shift=Math.max(-1,Math.min(1,offset/g.r))
  const clip=outside(v,g.z+13*shift*sign)
  return mask('gear'+index,clip,pinion(v,g))
}

export function drive(v:Turning,t:number,ribs:string){
  const gears=mounts(t).sort((a,b)=>v.front?a.z-b.z:b.z-a.z)
  const pins=gears.map((g,i)=>fitted(v,g,i)).join('')
  const z=v.front?-29:-146
  const brace=v.edge?'':mask('filigree',outside(v,z),group('ribs',ribs,v.matrix(z)))
  return group('escapement',casing(v)+pins+brace)
}

export function rear(v:Turning,t:number){
  const cover=round(0,0,body.r,'@iron',navy,7)+rim(547,'@brass',19)+rim(512,navy,8)
    +round(0,0,481,'@fuselage',navy,5)+rim(422,'@brass',8)
  const bolts=repeat(24,i=>rotate(i*15,pin(0,-516,i%3?10:17,true)))
  const flange=repeat(12,i=>rotate(i*30,path('M-9 -238L-32 -426Q0 -483 32 -426L9 -238Z','@lacquer',navy,5)
    +pin(0,-416,18,true)+round(0,-390,4,glint)))
  const movement=wheel(348,52,8,t*.33,'@brass',navy,6)+wheel(210,31,6,-t*.55,'@lacquer',navy,5)+pin(0,0,93,true,t)
  return group('rear-plate',cover+bolts+flange+movement,v.matrix(body.lo))
}
