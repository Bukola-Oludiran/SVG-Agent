/** One Turn • Oru and Ama. Single take. Two opposed 360° turns.
 * All angles are local rotations of an actor in a stationary camera.
 * The feet are outside this head-and-shoulder study. */
import {shot,type Actor} from '../poses.mts'
import {type V,type P,clamp} from '../../../src/construction/space.ts'
import {editLifePose} from '../../../src/construction/life/adjust.ts'
import type {Aim,LifeInput} from '../../../src/construction/life/model.ts'

export const fps=30,seconds=16,frames=fps*seconds
type Keys=[number,number][]
/** Cubic Hermite interpolation. Zero velocity at a reversal. */
function spline(knots:Keys,t:number){
  const first=knots[0]!,last=knots.at(-1)!
  if(t<=first[0])return first[1]
  if(t>=last[0])return last[1]
  const i=knots.findIndex(([a])=>a>t)-1
  const slope=(k:number)=>{
    if(k===0||k>=knots.length-1)return 0
    const [a,x]=knots[k-1]!,[b,y]=knots[k]!,[c,z]=knots[k+1]!
    const u=(y-x)/(b-a),v=(z-y)/(c-b)
    return u*v>0?2*u*v/(u+v):0
  }
  const [a,x]=knots[i]!,[b,y]=knots[i+1]!
  const u=(t-a)/(b-a),v=1-u
  return x+(y-x)*u*u*(1+2*v)+(b-a)*(u*v*v*slope(i)-v*u*u*slope(i+1))
}
function close(t:number,beats:number[]){
  return Math.max(0,...beats.map(k=>spline([[-.094,0],[0,1],[.045,1],[.181,0]],t-k)))
}
export function direction(actor:Actor,time:number){
  const ama=actor==='ama',side=ama?-1:1
  const t=clamp(time,0,seconds)
  const u=ama?t-.171*Math.sin(t*Math.PI/seconds)*Math.sin(t*.773)-.224*Math.sin(t*Math.PI/seconds):t
  const turn=spline([[0,0],[.59,0],[1.99,27],[3.1,40],[4.89,103],[5.67,127],
    [7.45,187],[8.73,216],[10.81,286],[11.98,315],[13.45,346],[15.46,360],[16,360]],u)
  const neck=spline([[0,17],[.54,18],[1.92,-4],[3.03,-11],[4.49,-23],[5.98,-19],
    [7.31,-15],[8.74,-14],[10.12,-22],[11.83,-12],[13.66,6],[15.41,17],[16,17]],u)
  const pitch=spline([[0,ama?10:4],[.53,ama?9:5],[1.35,14],[2.62,7],[3.88,4],[5.51,7],
    [7.48,10],[9.2,5],[11.18,3],[12.12,6],[13.79,12],[15.36,ama?10:4],[16,ama?10:4]],u)
  const roll=spline([[0,-4],[.7,-5],[2.14,2],[3.26,1],[4.9,-2],[7.05,3],[9.03,0],
    [10.77,-3],[12.49,1],[13.54,3],[15.42,-4],[16,-4]],u)
  const body=side*((ama?34:32)-turn-neck)
  const head:V=[side*neck,pitch,side*roll]
  const look=spline([[0,.386],[.49,.386],[.92,-.19],[1.99,-.22],[2.69,.042],[3.06,.073],
    [3.39,-.10],[4.47,.27],[5.3,.61],[6.68,.11],[9.62,0],[10.71,-.57],[11.48,-.52],
    [12.58,.03],[14.13,.35],[15.43,.386],[16,.386]],u)
  const v=spline([[0,ama?-.09:.085],[.5,ama?-.09:.085],[1.21,-.24],[2.43,.025],[3.18,.11],
    [4.16,.18],[5.69,.03],[10.93,.03],[12.77,.14],[13.6,-.19],[15.52,ama?-.09:.085],[16,ama?-.09:.085]],u)
  const gaze:P=[look*side,v]
  const strength=spline([[0,.81],[.61,.81],[1.62,.31],[2.82,.55],[4.76,.21],[7.63,.39],
    [11.6,.42],[12.81,.72],[13.99,.97],[15.61,.81],[16,.81]],u)
  const mouth=spline([[0,ama?.23:.14],[.66,ama?.23:.14],[1.43,.025],[2.32,.113],[4.37,.18],[6.74,.044],
    [10.91,.054],[12.86,.24],[13.96,ama?.52:.435],[14.59,.32],[15.69,ama?.23:.14],[16,ama?.23:.14]],u)
  const blink=close(t,ama?[1.34,3.63,12.39,14.1]:[.86,3.13,11.82,13.59])
  return {turn,body,head,gaze,strength,mouth,blink}
}
export function take(actor:Actor,time:number,pass:Aim['pass']='color',quality:Aim['quality']='detailed'):LifeInput{
  const {body,head,gaze,strength,mouth,blink}=direction(actor,time)
  const input=shot(actor,22,0,{pass,quality,azimuth:0,elevation:4,expression:'happy',scarf:'none',prop:'none',seat:'none',
    stroke:.835,gaze,strength,mouth,blink,width:1200,height:1280})
  const pose=editLifePose(input.pose,[{part:'neck',turn:head},{part:'body',turn:[body,0,0]}])
  return {...input,pose}
}
export function study(actor:Actor,yaw:number,pass:Aim['pass']='color',quality:Aim['quality']='detailed',controls:Partial<LifeInput>={}):LifeInput{
  return shot(actor,22,0,{quality,pass,azimuth:((yaw+180)%360+360)%360-180,elevation:6,
    expression:'happy',mouth:.159,gaze:[0,.063],scarf:'none',seat:'none',stroke:.835,...controls})
}
