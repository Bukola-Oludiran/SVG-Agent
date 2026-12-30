/** A track of footprints belongs to the stage. Pelvis motion, camera
 * position, lead actor and head turns cannot move a planted mark. */
import {type V,dist,turn,Y} from '../space'
import {type Placement,wrapAngle} from '../travel/course'
import {type Print,type Step,type Foot,footAt,rock,shoe} from '../winding/step'
import {change} from '../handoff/geometry'
import {type LifeSide} from '../life/cues'

export type Landing=Omit<Step,'start'>
export type FootTrack={start:Print,steps:Landing[]}
export type Walk=Record<LifeSide,FootTrack>
export function plant(x:number,z:number,yaw:number,y=0):Print{
  return {under:[x,y,z],yaw}
}
export function stride(stop:Print,times:[number,number,number,number],
  rise=.45,push=19,strike=11,sideways=0):Landing{
  const [lift,leave,land,settle]=times
  return {stop,lift,leave,land,settle,rise,push,strike,sideways}
}
export function markAt(track:FootTrack,time:number){
  let start=track.start,end=-Infinity
  let active:Step|undefined
  for(const s of track.steps){
    if(!(s.lift>=end&&s.lift<s.leave&&s.leave<s.land&&s.land<s.settle&&s.push>=0&&s.strike>=0&&s.rise>0))
      throw Error('Overlapping or invalid footfall')
    if(time>=s.lift){
      active={...s,start,stop:{...s.stop,yaw:start.yaw+wrapAngle(s.stop.yaw-start.yaw)}}
      start=s.stop
    }
    end=s.settle
  }
  const sole:Foot=active?footAt(active,time):shoe(rock(start,0),false)
  const expected=active&&time<=active.leave?active.start:start
  const fixed=rock(expected,sole.angle)
  return {sole,expected,index:track.steps.filter(s=>time>=s.land).length,anchor:sole.ground==='air'?undefined:fixed.contact}
}
export function walking(track:Walk,time:number,place:Placement){
  const map=(p:V)=>turn(p,Y,-place.yaw)
  const part=(side:LifeSide)=>{
    const {sole:f,anchor,expected,index}=markAt(track[side],time)
    const foot=shoe({frame:change(f.frame,map),yaw:wrapAngle(f.yaw-place.yaw),angle:f.angle,
      contact:f.contact&&place.local(f.contact),center:place.local(f.center)},f.ground==='air')
    const point=foot.ground==='toe'?foot.toe:foot.ground==='heel'?foot.heel:foot.center
    const pivot=f.ground==='flat'?f.center:anchor
    const slip=pivot?dist(place.world(point),pivot):0
    return {foot,slip,print:{side,pad:expected.under,yaw:expected.yaw,i:index},at:pivot,heel:place.world(foot.heel),toe:place.world(foot.toe)}
  }
  const left=part('left'),right=part('right')
  return {left,right,feet:{left:left.foot,right:right.foot}}
}
