import {type BirdModel,type Species,type Viewpoint,frozen,rig,drawBird} from '../../../src/construction/clockwork/bird.ts'
import {type P,type V,add,mul,dot,mix} from '../../../src/construction/space.ts'
import {type Finish,orient} from '../../../src/construction/clockwork/form.ts'
import {tracking,type Camera} from '../../../src/construction/travel/course.ts'
import {camera} from '../../../src/construction/life/model.ts'
import type {Chick} from './copper.mts'
import {doc,defs,shove,group} from '../station/style.mts'
import {withoutLight} from './proof-ink.mts'
import {lacquer} from './enamel.mts'

export function birdStudy(kind:Species,view:Viewpoint){
  const body=frozen(kind,view)
  // Rotate around a point inside the model. The spread wings then stay
  // within 111 local units of the pivot at every elevation.
  const lens=camera(view.azimuth,view.elevation)
  const [x,y]=lens.pt([kind==='pip'?.15:.075,.22,0])
  const scale=4.35
  const place=(part:string)=>shove(960-scale*x,540-scale*y,part,0,scale)
  const art=place(body.art)
  const colors=defs(true)+'<defs>'+lacquer()+'</defs>'
  const svg=doc(view.pass==='color'?colors+art:withoutLight(art))
  return {...body,svg,place}
}

function onRail(p:Chick,cam:Camera,rest:V[]){
  const {seat}=p
  if(!seat?.hold)return rest
  return rest.map((toe,i)=>{
    const [x,y]=seat.marks[i]!
    const at=add(mul(cam.x,(x-p.x)*100/p.size),cam.y,(p.y-y)*100/p.size)
    return mix(toe,add(at,cam.eye,dot(toe,cam.eye)),seat.hold)
  })
}

export function perched(p:Chick){
  const cam=tracking([0,0,0],p.yaw,p.tilt,23,1920/p.size,p.roll)
  return onSeat(p,cam,rig('copper',{...p,yaw:3,roll:0,tilt:2}))
}

export function emerging(p:Chick){
  const cam=tracking([0,0,0],0,0,46,1920/p.size)
  return onSeat(p,cam,rig('copper',{...p,tuck:1-(p.seat?.hold??0)}))
}

function onSeat(p:Chick,cam:Camera,model:BirdModel){
  const plot=orient({x:cam.x,y:cam.y,z:cam.eye})
  const feet=onRail(p,cam,model.feet)
  const point=(v:V):P=>[p.x+p.size*plot(v)[0],p.y-p.size*plot(v)[1]]
  function print(pass:Finish='color'){
    const ink=drawBird({...model,plot,feet},pass,p.size>440?872:535)
    const art=group('copper',group('fledgling',shove(p.x,p.y,ink.art,0,p.size/100)))
    return {...ink,art}
  }
  return {cam,print,feet:feet.map(point),model}
}
