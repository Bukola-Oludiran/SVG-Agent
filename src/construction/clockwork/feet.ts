/** Both ankle chains end at the actual contact, in the same basis used
 * to draw the perch. Do not stretch a painted claw onto the rail. */
import {type V,add,mix,tau,norm,sub,cross,dot} from '../space'
import {type Form,type Face,type Point,along,skin,egg} from './form'
import type {Build} from './bird'

export function legs(m:Build){
  return [0,1].flatMap(i=>leg(m,i,m.feet[i]!))
}

export function rest(body:Form,fold:number){
  return [0,1].map(i=>along(body,[(i?2:-15)+30*fold,-43+fold*19,i?12:-9]))
}

function leg(m:Build,i:number,pad:V){
  const {q,body,plot}=m
  const hip=along(body,[(i?8:-10)+q.fold*8,-18,i?10:-9])
  const knee=add(mix(hip,pad,.49),body.x,6.1)
  const joint=skin(plot,{name:'knee',base:'@brass',weight:.54},egg({...body,origin:knee},[2.36,2.36,2.36]))
  const rod={name:'shin',base:'@warmStrip',weight:.61}
  const tibia=skin(plot,rod,tube(body,[hip,knee],1.62))
  const shank=skin(plot,rod,tube(body,[knee,pad],1.243))
  const toes=[-1,1,0].map(k=>claw(m,pad,k))
  return [joint,tibia,shank,...toes]
}

function claw(m:Build,pad:V,k:number){
  const foot={...m.body,origin:pad}
  const curl=k===0?5.31:-8.41+1.61*k
  const arch=along(foot,[curl*.645,1.19,k*2.88])
  const tip=along(foot,[curl,-.54,k*4.14])
  const end=along(foot,[curl+.472,-1.747,k*4.14])
  const nail=tube(foot,[pad,arch,tip,end],.914)
  return skin(m.plot,{name:'claw',base:'@brass',weight:.571},nail)
}

function tube(body:Form,points:V[],radius:number):Face{
  const rows=points.length-1
  const f=norm(sub(points[rows]!,points[0]!))
  const u=norm(cross(f,Math.abs(dot(body.z,f))>.93?body.y:body.z))
  const v=cross(f,u)
  const surface=(s:number,t:number):Point=>{
    const end=points[Math.round(t*rows)]!
    const r=points.length>2&&t===1?.031:radius
    const at=add(add(end,u,r*Math.cos(tau*s)),v,r*Math.sin(tau*s))
    return {at,uv:[t,s]}
  }
  return {columns:10,rows,surface}
}
