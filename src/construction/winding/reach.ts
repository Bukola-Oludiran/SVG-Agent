/** Both arms share the same torso and shoulder solve. The preferred
 * elbow is chosen in the chest frame so the camera cannot steer it. */
import {add,mul,sub,dot,norm,perpendicular,turn,Y} from '../space'
import {reachChain} from '../pose'
import {type LifeInput} from '../life/model'
import {chestFrame} from '../life/surface'
import {shoulderPivot} from '../life/shoulder'
import {connectArm} from '../handoff/reach'
import type {ArmSeat} from '../handoff/load'
import type {WindingSupport} from './grip'

type Target=Pick<ArmSeat,'wrist'|'frame'>&{hand:Pick<ArmSeat['hand'],'spec'>}
export function workingElbow(job:LifeInput,seat:Target){
  const {wrist,frame,hand}=seat
  const side=hand.spec.side,sign=side==='left'?1:-1
  const [upper,lower]=job.pose.lengths[side==='left'?'leftArm':'rightArm']
  const {joint:a}=shoulderPivot(job.pose,side).at(wrist,'follow')
  const chest=chestFrame(job.pose),out=mul(chest.x,sign)
  const down=norm(add(mul(Y,-.72),chest.y,-.28))
  const rest=add(add(down,out,.46),chest.z,-.13)
  const ray=norm(sub(wrist,a)),first=perpendicular(ray,rest)
  const q=reachChain(a,wrist,add(a,first),upper,lower)
  const radius=dot(sub(q.joint,a),first)
  const middle=add(q.joint,first,-radius)
  const torso=job.pose.points.chest!
  function trial(angle:number){
    const arm=turn(first,ray,angle)
    const b=add(middle,arm,radius)
    const fore=norm(sub(wrist,b))
    const f=dot(fore,frame.y),sideways=dot(fore,frame.x)
    const d=sub(b,torso),clear=dot(d,out),forward=dot(d,chest.z)
    const edge=Math.max(0,1.017-clear-.68*Math.max(0,forward-.38))
    const parallel=Math.max(0,dot(ray,frame.y))
    const weight=3.89*(1-.981*Math.pow(parallel,6))
    const loss=(1-f)*3.26+sideways**2*weight+(1-dot(first,arm))*(.53+.38*parallel**4)+
      (Math.max(0,.772-f))**2*3.7+Math.max(0,b[1]-a[1]+.18)**2*4.7+
      edge*edge*9.8+Math.max(0,-.31-forward)**2*5
    return {angle,loss,b}
  }
  let best=trial(0)
  for(let i=-102;i<=102;i+=6){
    const q=trial(i)
    if(q.loss<best.loss)best=q
  }
  for(let d=3;d>.0004;d*=.5){
    for(const dir of [-1,1]){
      const next=trial(best.angle+dir*d)
      if(next.loss<best.loss&&Math.abs(next.angle)<=106)best=next
    }
  }
  return best.b
}
export function wield(input:LifeInput,grip:WindingSupport){
  const left=connectArm(input,grip.left,workingElbow(input,grip.left))
  const right=connectArm(left.job,grip.right,workingElbow(left.job,grip.right))
  const {v,job}=right
  return {left:{...left,job,v},right,v,job,grip}
}
export type WorkingPose=ReturnType<typeof wield>
