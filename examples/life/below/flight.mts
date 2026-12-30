/** Metres, seconds, Y up. Cache sample positions only. A camera cut does
 * not change the falling body's velocity. Lift builds on the downstroke. */
import {type V,add} from '../../../src/construction/space.ts'
import {at,pulse,ease} from '../station/company.mts'

const start=1136
function force(t:number,v:V):V{
  const air=5.31*ease(t,1306,1367)
  const flight=ease(t,1388,1402)
  const stroke=17.8*pulse(t,1403,11,9)+8.4*pulse(t,1423,9,8)+9.86*pulse(t,1443,10,8)
  const x=-.572-.93*v[0]-2.82*ease(t,1210,1395)-3.14*flight
  const y=-9.81-1.391*v[1]+air+6.116*flight+stroke
  const z=.286*Math.sin(t*.091)-2.5*v[2]
  return [x,y,z]
}
type State={pose:V,velocity:V}
function step(f:number,{pose,velocity}:State){
  const h=1/240
  for(let j=0;j<8;j++){
    const dv=force(f+j/8,velocity)
    pose=add(pose,add(velocity,dv,.5*h),h)
    velocity=add(velocity,dv,h)
  }
  return {pose,velocity}
}
function integrate(){
  const samples=[]
  let state:State={pose:[0,0,0],velocity:[-.781,-.117,.238]}
  for(let f=start;f<=1460;f++){
    samples.push(state)
    state=step(f,state)
  }
  return samples
}

const path=integrate()
export function fall(t:number){
  const {pose,velocity}=path[t-start]!
  const c=at(t)
  const x=c([1147,4],[1242,1.26],[1288,.656],[1311,-.53],[1345,-1.604],[1373,-1.326],[1407,-1.64],[1461,-2.638])
  const y=c([1147,9],[1249,4.61],[1274,2.08],[1303,.474],[1319,-.57],[1341,-1.17],[1362,-.585],[1405,1.22],[1460,.424])
  const z=c([1147,0],[1268,-.391],[1292,-1.595],[1317,-1.741],[1351,.23],[1396,.26],[1461,-.2])
  const lead=add(pose,[x,y,z])
  return {pose,lead,velocity}
}
