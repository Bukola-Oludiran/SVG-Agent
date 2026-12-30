/** Registration for the optional physical cues in the screening room.
 * The camera can see through an occluder with these guides enabled. */
import {writeFileSync} from 'node:fs'
import {type P,type V} from '../../../src/construction/space.ts'
import {act,type Frame} from './score.mts'
import {type CameraName,optics} from './camera.mts'
import {iris,throat} from './set.mts'

const mark=([x,y]:P)=>[Math.round(x*10)/10,Math.round(y*10)/10] as P
function projected(f:Frame,view:CameraName){
  const lens=optics(f,view)
  const pin=(p:V)=>mark(lens.first.plate.project(f.lead.place.local(p)))
  const cast=[lens.first,lens.last].map(({p,plate})=>{
    const project=(v:V)=>mark(plate.project(v))
    const hand=p.actor.grip[p.lead?'right':'left']
    const foot=([p.marks.left.foot,p.marks.right.foot]).map(q=>{
      const points:P[]=[]
      if(q.ground==='heel'||q.ground==='flat')points.push(project(q.heel))
      if(q.ground==='toe'||q.ground==='flat')points.push(project(q.toe))
      return points
    })
    const pads=hand.load>0?hand.contacts.map(c=>project(p.actor.grip.at(c.point))):[]
    return {hand:project(p.actor[p.lead?'left':'right'].seat.wrist),pads,foot}
  })
  return {bow:pin(f.bow),bit:pin(f.at([.658,0,0])),touch:f.touch&&pin(f.touch.first.point),cast}
}
export function chart(carrier:'oru'|'ama'){
  return Array.from({length:240},(_,i)=>{
    const f=act(i+1,{carrier})
    return {load:Math.round(f.load.share*100),state:f.load.state,opening:Math.round(100*iris(f.t)/throat),
      river:projected(f,'river'),tower:projected(f,'tower'),close:carrier==='oru'?projected(f,'close'):undefined}
  })
}
if(process.argv[2]==='--write'&&process.argv[3])writeFileSync(process.argv[3],JSON.stringify({oru:chart('oru'),ama:chart('ama')})+'\n',{flag:'wx'})
