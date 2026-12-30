/** Brass collars, enamel panels and studs on a cylinder. A panel is an
 * angular span. Only the part between the two tangents is visible. */
import {type Turning,wall,panel} from '../../../src/construction/clockwork/round.ts'
import {rad,type P,range} from '../../../src/construction/space.ts'
import {glint,navy,ice,path,group,loop,repeat} from '../station/style.mts'
import {clockSize as drum} from './shot-depth.mts'

function straps(v:Turning){
  const edge=(lo:number,hi:number,color:string)=>path(wall(v,{...drum,lo,hi}),color,navy,2*v.scale)
  const rim=(z:number)=>path(wall(v,{...drum,lo:z,hi:z+2.23}),glint)
  return edge(-167,-151,'@warmStrip')+rim(-164)+edge(-147,-140,'@brass')
    +edge(-126,-122,'#73eddb')+edge(-25,-12,'@warmStrip')+rim(-23)
    +edge(-8,14,'@brass')+rim(8)
}

function stud(v:Turning,a:number,z:number){
  const ring=(r:number)=>loop(range(24,j=>{
    const t=j*Math.PI/12
    return v.circle(drum.r,a+Math.cos(t)*r/drum.r,z+Math.sin(t)*r)
  }))
  const dark=path(ring(12),navy)
  return dark+path(ring(9.5),'@brass')+path(ring(6.5),navy)+path(ring(5),'@gem')+path(ring(2),ice)
}

function vent(v:Turning,a:number){
  const slot=(z:number,u:number,w:number)=>{
    const pts:P[]=[[a-u,z],[a-u+.016,z-w],[a+u-.016,z-w],[a+u,z],[a+u-.016,z+w],[a-u+.016,z+w]]
    return loop(pts.map(([t,h])=>v.circle(drum.r,t,h)))
  }
  const face=path(slot(-74,.069,31),navy,'@brass',3.5*v.scale)
  const light=path(slot(-74,.056,22),'@lacquer',navy,1.55*v.scale)
  const centre=path(slot(-74,.044,4.3),'@fresh')+path(slot(-74,.023,1.12),glint)
  return face+light+centre
}

function pane(v:Turning,i:number){
  const a=15*rad*i,delta=Math.atan2(Math.sin(a-v.centre),Math.cos(a-v.centre))
  const w=Math.PI/24
  const lo=a+Math.max(-w,-Math.PI/2-delta),hi=a+Math.min(w,Math.PI/2-delta)
  if(hi<=lo)return ''
  const d=panel(v,{r:drum.r,lo:-118,hi:-31},[lo,hi])
  const base=path(d,i%2?'@fuselage':'@lacquer',navy,2.9*v.scale)
  const bolt=(b:number)=>Math.abs(delta+b)<1.54?stud(v,a+b,-74):''
  return base+(Math.abs(delta)<1.501?vent(v,a):'')+bolt(-.099)+bolt(.099)
}

export function casing(v:Turning){
  if(v.level)return ''
  const side=path(wall(v,drum),'@iron',navy,6*v.scale)
  return group('casing',side+straps(v)+repeat(24,i=>pane(v,i)))
}
