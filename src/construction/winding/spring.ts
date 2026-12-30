/** A warded socket, reversible input arbor and one-way ratchet.
 * All angles are degrees, positive clockwise as seen from outside.
 * The result is a function of exposure time, including fractional
 * frames. Seeking backwards never unwinds the spring in story time. */
import {type V,clamp,turn,add,mul,sub,dot,cross,dist,mix,norm} from '../space'
import {type Drawing,change} from '../handoff/geometry'
import {clockKey,keyTip} from '../handoff/key'
import type {Position} from './grip'
export type WindStroke={start:number,stop:number,back:number}
export type Cycle={
  strokes:WindStroke[],approach:number,engage:number,withdraw:number,clear:number,
  arc:number,pitch:number,depth:number,unlock:number,rate:number
}
export type Socket={face:V,axis:V,up:V}
export function ease(t:number,a:number,b:number){
  const k=clamp((t-a)/(b-a))
  return k*k*(3-2*k)
}
/** An offset bit must pass through the channel. The full key may
 * rotate only after the final shoulder has cleared the outer plate. */
export const channel={radius:.052,halfWidth:.039,height:.182,bottom:.017,wall:.032}
export function keyProfile(key:Drawing=clockKey()){
  const rows=key.surfaces.filter(q=>q.name.includes('bit')||q.name==='bridge')
    .flatMap(q=>q.rows.flat())
  const back=Math.min(...rows.map(q=>q[0]))
  const gap=Math.min(...rows.map(([,y,z])=>Math.max(channel.radius-Math.hypot(y,z),
    Math.min(channel.halfWidth-Math.abs(z),channel.height-y,y-channel.bottom))))
  return {back,gap,required:keyTip-back+channel.wall}
}
const spec=keyProfile()
export function dock(s:Socket,depth:number,angle=0):Position{
  const x=norm(s.axis),z=norm(cross(x,s.up)),y=cross(z,x)
  const basis=change({x,y,z},p=>turn(p,x,angle))
  return {center:add(s.face,x,depth-keyTip),basis}
}
export function fitSocket(key:Position,s:Socket,angle:number){
  const {basis:b,center}=key
  const tip=add(center,b.x,keyTip)
  const n=norm(s.axis),d=sub(tip,s.face)
  const depth=dot(d,n),axisError=dist(b.x,n),off=dist(d,mul(n,depth))
  const rollError=dist(dock(s,depth,angle).basis.y,b.y)
  return {depth,off,axisError,rollError,cleared:depth>=spec.required,
    clearance:Math.min(spec.gap,channel.radius-.042)-off-axisError*Math.max(0,depth)-rollError*channel.height}
}
/** A follower rises on the advance ramp. The short return is the
 * drop onto the next step. The tooth drawing uses the same function. */
export function camLift(turns:number){
  const phase=turns-Math.floor(turns)
  return phase*(1-ease(phase,.92,1))
}
/** The crown touches the mouth of the socket before advancing.
 * Only the drive half-stroke stores energy. A falling pawl clicks
 * once per tooth. The first tick is distinct from the winding noise. */
export function makeSpring(c:Cycle){
  const {strokes,approach,engage,withdraw,clear,arc,pitch,depth,rate,unlock}=c
  const teeth=Math.round(arc/pitch)
  if(![approach,engage,withdraw,clear,arc,pitch,depth,rate,unlock].every(Number.isFinite)||
      !Number.isSafeInteger(teeth)||teeth<1)throw Error('Use a finite cycle and a whole tooth count')
  if(!(depth>=spec.required&&depth<.72&&spec.gap>0))throw Error('Check the bit and collar clearances')
  if(!(pitch>0&&arc>0&&Math.abs(teeth*pitch-arc)<1e-7&&rate>0&&strokes.length>0))
    throw Error('Each drive must end on a tooth')
  if(!(approach<engage&&withdraw<clear&&unlock>=strokes[0]!.start))throw Error('Check engagement timing')
  let cursor=engage
  const clicks:number[]=[]
  const amount=(t:number,start:number,end:number)=>{
    // The thumb takes up play early. Slow against the loaded spring.
    const v=clamp((t-start)/(end-start))
    return ease(v+.169*Math.sin(Math.PI*v),0,1)
  }
  for(const {start,stop,back} of strokes){
    if(![start,stop,back].every(Number.isFinite)||!(cursor<=start&&start<stop&&stop<back&&back<=withdraw))throw Error('Finish each stroke before retracting')
    for(let j=1;j<=teeth;j++){
      let lo=start,hi=stop
      for(let k=0;k<38;k++){
        const m=(lo+hi)/2
        if(amount(m,start,stop)*teeth<j)lo=m
        else hi=m
      }
      clicks.push(j===teeth?stop:hi)
    }
    cursor=back
  }
  function state(t:number){
    if(!Number.isFinite(t))throw Error('Use a finite exposure time')
    const bearing=ease(t,approach,engage)-ease(t,withdraw,clear)
    let drum=0,angle=0,resistance=0
    for(const [i,{start,stop,back}] of strokes.entries()){
      // Hold for one frame or half of a short return. Never divide by a zero interval.
      const turnBack=stop+Math.min(1,(back-stop)/2)
      const a=amount(t,start,stop),b=ease(t,turnBack,back)
      drum+=a*arc
      angle+=(a-b)*arc
      const take=ease(t,Math.max(engage,start-5),start+3)
      const release=1-ease(t,stop-2,Math.min(back,stop+3))
      resistance+=take*release*(.35+.26*i/strokes.length+.38*a)
    }
    const drive=drum/pitch
    const lift=camLift(drive)
    const t0=t-unlock
    const tick=rate/2
    let second=0
    if(t0>0){
      const n=Math.floor(t0/rate)
      second=n+ease(t0-n*rate,0,rate*.124)
    }
    const six=ease(t0,rate,rate*1.21)
    const swing=t0<0?0:Math.cos(Math.PI*t0/tick)*(.38+.62*ease(t0,0,tick*2))*ease(t0,0,tick*.26)
    return {bearing,depth:bearing*depth,angle,drum,teeth:Math.floor(drive+1e-9),lift,
      resistance:clamp(resistance),swing,beat:Math.max(0,t0/tick),hour:179.5+.5*six,
      minute:354+6*six,second:348+6*second,lit:ease(t0,-1,tick*.92),six}
  }
  return {state,clicks,c}
}
export type Drive=ReturnType<ReturnType<typeof makeSpring>['state']>
/** Split the stem and each individual tooth at the actual face plane.
 * The key keeps its original length behind the plate. Only the outside
 * part is visible. End the cut on a ring of vertices, even mid-bevel. */
export function exposedKey(depth:number,shaft:import('../handoff/hand').Character='ama'):Drawing{
  const key=clockKey(shaft)
  if(depth<=0)return key
  const cut=keyTip-depth
  key.surfaces=key.surfaces.flatMap(s=>{
    const points=s.rows.flat(),a=Math.min(...points.map(p=>p[0])),b=Math.max(...points.map(p=>p[0]))
    if(a>=cut)return []
    if(b<=cut)return [s]
    if(s.name==='barrel'){
      const i=s.rows.findIndex(r=>r[0]![0]>cut)
      const row=s.rows[i-1]!,next=s.rows[i]!,u=(cut-row[0]![0])/(next[0]![0]-row[0]![0])
      return [{...s,rows:[...s.rows.slice(0,i),row.map((p,k)=>mix(p,next[k]!,u))]}]
    }
    // Independent lengthwise bands on the bit end in a flat sawn section.
    // The cut cap sits inside the black keyway.
    return [{...s,rows:s.rows.map(r=>r.map(([x,y,z]):V=>[Math.min(x,cut),y,z]))}]
  })
  return key
}
