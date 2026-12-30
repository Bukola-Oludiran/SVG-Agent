/** The outer ring carries the spring. The red tongue is on the input
 * collar. The small hooked pawl lifts on each advancing tooth. */
import {type Camera,type V,type P,range,rad,Y,add,mul,cross,ink,plum,bronze,sun,milk,pt,
  star,round,repeat,rim,arc,path,stroke,rotate,shove,group,plane} from './ink.mts'
import {drum,wheel,jewel,pin,leafMark,black,gold,edge,leaf,fire,marine} from './metal.mts'
import {socket} from './score.mts'
import {channel,type Drive,ease,camLift} from '../../../src/construction/winding/spring.ts'
export const arborNormal=mul(socket.axis,-1)
export const arborRight=cross(Y,arborNormal)
const front=socket.face
const mount=(d:number)=>add(front,arborNormal,d/100)
const flute=(angle:number,k:number,q:Drive)=>rotate(angle,leafMark(0,-47.15,0,4.6,edge,.17)
  +round(0,-46.971,1.96,ink,bronze,.21)+jewel(0,-46.971,1.735,ease(q.drum,k*90-12,k*90))
  +round(0,-46.971,8,'@ice',undefined,0,.82*ease(q.drum,k*90-12,k*90)))
function barrel(phase:number){
  const metal=round(0,0,24.1,gold,ink,.796)+rim(22.18,bronze,.756)
    +rim(20.813,milk,.667)+round(0,0,19.297,edge,bronze,.71)
    +round(0,0,18.68,gold,ink,.46)
  const bow=repeat(3,i=>rotate(85+i*93.97,pin(0,-15.393,1.752,false,-15*i-21)))
  const cut=channel.halfWidth*100,h=channel.height*100,r=channel.radius*100
  const d='M'+pt(-cut,-3)+'V'+(-h+.468)+'L'+pt(-cut+.45,-h)+'H'+(cut-.45)+'L'+pt(cut,-h+.468)+'V-3L4.511 -2.88A'+pt(r,r)+' 0 1 1 -4.511 -2.88Z'
  const slot=path(d,'#160f27',milk,1.08)+path(d,'#181026',bronze,.573)
    +stroke('M-3.46 -15.06V-3.16L-4.21 -2.27A4.7 4.7 0 0 0 -1.22 4.45','#884234',.56)
  const needle=path('M-3.99 -19.796 L0 -30.271 L3.99 -19.796 Q0 -17.528 -3.99 -19.796Z',fire,ink,.56)
    +path('M0 -28.61L-.39 -20.873L-2.67 -20.773Z',milk)+round(0,-21.44,.984,milk,bronze,.26)
  const inscribe=stroke(arc(10.25,38,326),bronze,.4)+stroke(arc(11.06,35,330),milk,.34)
  return rotate(phase-29,metal+inscribe+bow+needle+slot)
}
function outer(q:Drive){
  const bolts=repeat(8,i=>rotate(i*45+3,pin(0,-55.11,2.483,false,56+i*37)))
  const ring=round(0,0,59.32,black,ink,.873)+rim(57.6,gold,2.137)
    +rim(54.24,edge,4.931)+rim(51.79,plum,.59)+rim(51.31,milk,.46)
    +rim(47.91,marine,6.518)+rim(44.612,sun,.63)+rim(43.7,ink,.808)+bolts
  const scale=repeat(72,i=>rotate(i*5,stroke(i%3?'M0 -49v1.37':'M0 -50.1v3.6',i%3?sun:milk,i%3?.343:.686)))
  return ring+scale+flute(0,1,q)+flute(90,2,q)+flute(180,3,q)+flute(-90,4,q)
}
const pivot:P=[-17.16,-47.2]
const angle=74,throwAngle=-18.628
const turn=(p:P,degree:number):P=>{
  const c=Math.cos(rad*degree),s=Math.sin(rad*degree)
  return [c*p[0]-s*p[1],s*p[0]+c*p[1]]
}
/** Trace the pawl tip in the rotating plate. The first and last
 * points are shared between teeth. Include extra points on the drop. */
export function follower(phase:number):P{
  const tip=turn([16.02,8.66],throwAngle*camLift(phase))
  return turn([tip[0]+pivot[0],tip[1]+pivot[1]],angle)
}
const tooth=[...range(18,i=>.92*i/18),...range(20,i=>.92+.08*i/20)]
  .map(u=>turn(follower(u),-15*u)).reverse()
function pawl(q:Drive){
  const finger=path('M-4 2.5 Q-8 -4 2 -6 Q10 -6 14 -3 Q17 -.6 16.737 3.865 L16.02 8.66 L10.59 5.357 L12.281 1.6 Q5 .004 4.951 2.111Z',gold,ink,.611)
    +stroke('M2 -4.628Q16 -5.528 15.56 2.081',milk,.552)+stroke('M10.648 5.5L16.13 8.58','#733533',.763)
  return rotate(angle,shove(...pivot,rotate(throwAngle*q.lift,finger)+pin(0,0,4.021,false,32)))
}
export function arbor(v:Camera,q:Drive){
  const project=(p:V,s:string)=>plane(v,p,arborRight,Y,s)
  const roll=(z:number,r:number,length:number,cap:string,hue:string,w:number,d=0)=>
    drum(v,mount(z),arborRight,Y,arborNormal,r,length,cap,hue,w,d)
  const collar=roll(-41,59.5,66,round(0,0,59.5,black,ink,.77),'@cheek',1.1,24)
    +roll(-36,60.17,6,round(0,0,60.17,black,ink,.82),edge,.721)
    +roll(-22,55.74,16,round(0,0,55.74,black,ink,.698),marine,.621,52)
    +roll(-19,56.54,3.6,round(0,0,56.54,black,ink,.582),gold,.554)
    +roll(-15.21,56.13,4,round(0,0,56.13,black,ink,.602),black,.604)
    +roll(-11.5,59.32,4.8,outer(q),gold,.695)
  const gear=wheel(43.44,24,8,q.drum,edge,ink,.455,tooth)
    +rotate(q.drum,
      rim(34.27,gold,3.14)+rim(32.9,bronze,.346)
      +repeat(24,i=>rotate(i*15,round(0,-34.12,.737,plum,milk,.21))))
    +round(0,0,31.2,black,ink,.591)+rim(29.61,'#e88b43',.552)
    +rotate(q.drum-90,leafMark(0,-35.94,0,6.54,leaf,.43)+jewel(0,-36,2.836,.42+q.lit*.57))
    +repeat(3,i=>{
      const amount=Math.min(1,Math.max(0,q.drum/90-i))
      return rotate(i*90,stroke(arc(29.71,-86,-4),'#713b45',1.616)
        +(amount>0?stroke(arc(29.71,-86,-86+82*amount),'#5be6d7',1.62):''))
    })
  const plate=project(mount(-9),gear)+project(mount(-7.4),pawl(q))
  const core=roll(-5,26.12,5.24,round(0,0,26.12,gold,ink,.66),edge,.687,28)
    +roll(-2.93,25.497,2.54,round(0,0,25.497,black,ink,.481),black,.596)
    +roll(0,24.1,3.24,barrel(q.angle),gold,.584)
  const glow=project(mount(1.2),rotate(q.drum-90,
    round(0,-36,12.1,'@ice',undefined,0,.467)+star(-.64,-36,3.231,milk,.73)))
  return group('winding-arbor',collar+plate+core+glow)
}
