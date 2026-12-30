/** The studio's arm exercise. The arm and all fingers travel in 3D.
 * Both shoulders receive identical wrist targets. The old socket is
 * fixed, the new shoulder moves. Export each pose as normal Life cues. */
import {shot,type Actor,type Frame} from '../poses.mts'
import {stage,type LifeInput} from '../../../src/construction/life/model.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import {safe,type LifeSide} from '../../../src/construction/life/cues.ts'
import {add,mul,sub,turn,cross,dist,dot} from '../../../src/construction/space.ts'
import {shoulderPivot} from '../../../src/construction/life/shoulder.ts'
export function lift(actor:Actor,frame:Frame,side:LifeSide,degrees:number,plane:number,mode:'follow'|'fixed'='follow'){
  const source=shot(actor,22,0,{scarf:'none',seat:'none',expression:'listen'},frame)
  const v=stage(source),q=v.limb(side,'Arm')
  const x=turn(mul(v.chest.x,q.sign),v.chest.y,-q.sign*plane)
  const axis=safe(cross(mul(v.chest.y,-1),x))
  const center=shoulderPivot(source.pose,side)
  const direction=turn(safe(sub(q.c,q.a)),axis,degrees)
  const radius=Math.min(dist(q.c,q.a),q.upper+q.lower)
  // Use the largest radius within reach of both shoulders. The user
  // can compare the two constructions without losing the hand target.
  const at=(t:number)=>add(q.a,direction,t)
  let d=radius
  for(let j=0;j<14;j++){
    const offset=sub(center.at(at(d),mode).joint,q.a)
    const along=dot(direction,offset),perp=dot(offset,offset)-along*along
    const limit=along+Math.sqrt(Math.max(0,(q.upper+q.lower)**2-perp))
    d=Math.min(radius,limit)
  }
  const dst=at(d)
  const pose=(family:'fixed'|'follow')=>{
    const moved=editLifePose(source.pose,[{part:side==='left'?'leftHand':'rightHand',to:dst,shoulder:family}])
    for(const [label,p] of Object.entries(source.pose.points)){
      if(label.startsWith(side)&&/(Thumb|Index|Middle|Pinky|Ring|F[1-5][1-3])$/.test(label)){
        moved.points[label]=add(dst,turn(sub(p,q.c),axis,degrees))
      }
    }
    return moved
  }
  const before:LifeInput={...source,pose:pose('fixed'),shoulders:'classic'}
  const fitted:LifeInput={...source,pose:pose(mode),shoulders:'fitted'}
  return {before,fitted}
}
