/** A cut always changes the question. The eyelines, key and bird belong
 * to the actors. The camera reads them without altering their positions. */
import {tracking,type Camera} from '../../../src/construction/travel/course.ts'
import {type V,type PlayerId,at,ease,mix,add,pulse} from './company.mts'
import type {Frame} from './score.mts'
import {portal} from '../return/set.mts'
import {climb} from './pip.mts'

export const cuts=[
  [1,'A hand to hold'],[61,'The morning express'],[121,'The station captain'],[163,'Four steps'],
  [206,'The offer'],[235,'The weight changes hands'],[271,'Inspection'],[308,'Permission to depart'],
  [345,'One short'],[391,'A call'],[414,'The far bank'],[453,'Against the wind'],[541,'Here!'],
  [603,'Touchdown'],[654,'The last passenger'],[723,'All aboard'],[749,'The gate opens'],[781,'Together'],[844,'The leap'],[969,'The other shore']
] as const
export const shot=(t:number)=>cuts.filter(([a])=>t>=a).at(-1)!
export type Unit=PlayerId|'pip'
export const mark=portal.world([0,4.18,1.367])
type FramePlan={cam:Camera,players:Unit[],start:number,night:boolean,station:boolean}
export function photograph(f:Frame):FramePlan{
  const {t,sena,pip}=f,c=at(t)
  const [start]=shot(t)
  const plan=(aim:V,yaw:number,pitch:number,distance:number,width:number,roll:number,...players:Unit[]):FramePlan=>
    ({cam:tracking(aim,yaw,pitch,distance,width,roll),players,start,night:yaw>108&&yaw<225,station:t<781&&start!==453})
  if(t<=60){
    const u=ease(t,1,64)
    return plan([-6.651+.26*u,5.95-.147*u,.038-.574*u],-6-6*u,4-6*u,32,8.859+2.45*u,.96*pulse(t,33,21,24),'oru','ama')
  }
  if(t<=120){
    const u=ease(t,55,128)
    return plan([-2.77-3.118*u,6.243-1.835*u,-2.9+.3*u],-23+16*u,11-5*u,47,38.48-18.943*u,-1.24+1.17*u,'sena','oru','ama')
  }
  if(t<=162){
    const u=ease(t,111,169)
    return plan(add(sena.eye,[-.46+.08*u,-.247+.132*u,0]),-7-10*u,-5+6*u,29,4.162-.647*u,-1.073+u,'sena')
  }
  if(t<=205){
    const u=ease(t,155,219)
    return plan([-6.096-.049*u,4.012+.393*u,-2.416+.618*u],-12+22*u,3-6*u,27,16.878-1.34*u,-.557+.61*u,'sena','oru','ama')
  }
  if(t<=234){
    const u=ease(t,198,246)
    return plan([-7.32+.103*u,6.06-.332*u,-.91],28+7*u,1+5.4*u,26,7.79-1.061*u,.47-.83*u,'oru','sena')
  }
  if(t<=270){
    const u=ease(t,227,281)
    return plan(add(mix([-6.368,5.41,-.15],f.key.center,.53),[.084*u,0,0]),36-15*u,15-9*u,32,3.428-.328*u,-3.16+3*u,'oru','sena')
  }
  if(t<=307){
    const u=ease(t,266,316)
    return plan([-6.871+.493*u,5.984-.074*u,-1.13],17-17*u,3-5*u,28,7.581-1.294*u,.245-u,'oru','sena')
  }
  if(t<=344){
    const u=ease(t,303,350)
    return plan([-6.329-.337*u,5.71+.731*u,-1.15],-31+18*u,-5-6*u,25,6.885-.978*u,-1.61+1.16*u,'sena')
  }
  if(t<=390){
    const u=ease(t,340,391)
    return plan(add(mark,[0,-1.634+1.273*u,0]),61+12*u,-6-7*u,39,15.72-6.731*u,2.4-3.6*u)
  }
  if(t<=413){
    const u=ease(t,386,422)
    return plan(add(sena.eye,[.063+.33*u,-.051,0]),-7+3*u,5-3*u,27,3.417+.633*u,-2+1.28*u,'sena')
  }
  if(t<=452){
    const u=ease(t,409,460)
    return plan([-6.11+.15*u,5.76+.652*u,-1.129],8-8*u,3-12*u,33,11.52+.975*u,1.233-3.04*u,'oru','sena','ama')
  }
  if(t<=540){
    const q=climb(t)
    const u=ease(t,453,540)
    const w=c([448,11.3],[464,6.45],[483,5.672],[507,7.886],[523,9.624],[544,6.584])
    const look=c([453,-3.18],[475,-.732],[492,-1.14],[523,-1.649],[537,-1.367])
    const h=c([449,.617],[469,.361],[484,-.005],[507,.081],[522,1.141],[539,.973])
    return plan(add(mix(q,pip.here,.278),[look,h,0]),12-31*u,-4+14*u,22,w,
      c([449,-6],[469,5],[492,16],[524,-8],[551,4]),'pip')
  }
  if(t<=653){
    const u=ease(t,541,606),v=ease(t,601,659),hit=pulse(t,626,7,14)
    const wide:V=[-6.27-.578*u,5.665-.352*u,-1.592+.567*u]
    const palm:V=[-7.527+.169*v,5.875-.302*hit+.216*v,-1.483+.209*v]
    if(t<=582)return plan(wide,5+15*u,-4+8*u,28,6.88+1.426*u,1.557-2.291*u,'sena','oru')
    if(t>=603)return plan(palm,22-4*v,1+6*v,24,7.143-1.017*v,-1+1.56*hit,'sena','pip','oru')
    // Pip's beak enters before the touchdown cue. Keep him on Sena's
    // projection from outside the left edge. Move the lens to her glove.
    const amount=ease(t,582,603)
    const follow=(a:number,b:number)=>a+(b-a)*amount
    return plan(mix(wide,palm,amount),follow(5+15*u,22-4*v),follow(-4+8*u,1+6*v),follow(28,24),
      follow(6.88+1.426*u,7.143-1.017*v),follow(1.557-2.291*u,-1+1.56*hit),'sena','pip','oru')
  }
  if(t<=722){
    const u=ease(t,644,726)
    return plan([-7.381+.048*u,6.624+.057*u,-1.02],13-15*u,7-3*u,28,4.87-.443*u,-.795+.687*u,'sena','pip')
  }
  if(t<=780){
    const u=ease(t,718,758)
    if(t<749)return plan(add(mark,[0,-.355-.839*u,0]),73-11*u,-8+4*u,41,8.72+5.139*u,.62-2*u)
    const v=ease(t,741,786)
    return plan(mix([-9.108,6.157,-.419],[-9.728,6.313,-.923],v),47-14*v,7+3*v,48,21.735+9.3*v,-1.597+2.5*v,'sena','pip','oru','ama')
  }
  if(t<=843){
    const u=ease(t,774,848)
    return plan([0,5.884+.027*u,-.54],-3+6*u,2.8-6.72*u,39,10.564+6.51*u,-1+.99*u,'oru','sena','ama','pip')
  }
  return plan([0,0,0],6,4,55,46,0)
}
export const lookBook=()=>tracking([0,3.856,0],12,3,38,15.993)
