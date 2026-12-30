import {swing,type ArcChoice} from '../../../src/motion/acting/arcs.ts'
import {type XY,range,rotate,offset,smooth} from '../../../src/motion/acting/score.ts'
import {type Lesson,values,trace,mag,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Arcs',kind:'arcs',files:engine('arcs','score'),
 teaching:'Place the pivot before drawing the arc. Check length at the midpoint. Space the drawings along the curve to preserve the timing.',
 metric:'Move an endpoint about a known joint. Measure the maximum relative length error and angular travel against an independently spaced chart. Check both endpoints.',
 seed:{route:'chord',clock:'frame'},
 language:{route:{chord:'Draw a straight in-between.',bow:'Bend the path with a sine bow through the midpoint.',orbit:'Recover the pivot from the chord and sweep. Rotate the radius.'},clock:{frame:'Divide the curve into equal time steps.',distance:'Follow the spacing chart along the curve.'}},
 exercises:[['chin','elbow','leg'],['kick','step'],['wrist','wing']],
 grade(c,r){
   const j=['chin','elbow','leg','kick','step','wrist','wing'].indexOf(c.family)
   const n=Math.ceil((.57+.017*j)*c.fps/c.speed),theta=(j%2?1:-1)*(72+19*c.load+7*j+c.angle*.35)
   const pivot:XY=[c.scale*.6,c.scale*.9],radius=c.scale*.69
   const a=rotate([radius,0],c.angle)
   const start=offset(pivot,a),end=offset(pivot,rotate(a,theta))
   let endpoints=0,angle=0
   const errors=trace(n+1,i=>{
      const t=i/n,q=.11*t+.89*smooth(t),p=swing(start,end,theta,t,q,r as ArcChoice)
      const phi=Math.atan2(p[1]-pivot[1],p[0]-pivot[0])-c.angle*Math.PI/180
      const u=phi-q*theta*Math.PI/180
      angle=Math.max(angle,Math.abs(Math.atan2(Math.sin(u),Math.cos(u))))
      if(i===0||i===n)endpoints+=range(p,i?end:start)
      return range(p,pivot)/radius-1
   })
   const length=mag(errors)
   return values(Math.exp(-7*length-3*angle-endpoints),length<.009&&angle<.019&&endpoints<.01,{length,angle,endpoints})
 }
}
