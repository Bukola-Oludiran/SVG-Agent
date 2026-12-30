/** Continuous running in set space. Mark the places that carry weight
 * first. A foot remains on the same heel or toe through the roll. Only
 * its recovery path is specified relative to the moving pelvis. */
import {type V,sub,add,lerp,clamp} from '../space'
import {type LifeSide} from '../life/cues'
import {spin} from '../handoff/geometry'
import {cue,type Marks} from '../winding/timing'
import {sole,rock,shoe,type Foot} from '../winding/step'
import {type Path,type Placement,wrapAngle} from './course'

export type Strike={
  side:LifeSide,t:number,s:number,h:number,lane:number,
  /** Apex lift of the following leap. Omit for a running stride. */
  leap?:number, yaw?:number, spread?:number
}
export type Gait={
  base:number,compression:number,rebound:number,reach:number,stance:number,
  curl:number,spread:number,sway:number,strike:number,push:number
}
export const sprint:Gait={base:3.78,compression:.326,rebound:.142,reach:.819,stance:.723,
  curl:2.26,spread:.206,sway:.092,strike:8,push:54}
export const bound:Gait={base:3.665,compression:.301,rebound:.121,reach:.754,stance:.764,
  curl:1.954,spread:.294,sway:.128,strike:10,push:48}
export const sign=(side:LifeSide)=>side==='left'?1:-1
const blend=(a:number,b:number,u:number)=>lerp(a,b,clamp(u))
export function stride(path:Path,plan:Strike[],style:Partial<Gait>={}){
  const g={...sprint,...style}
  if(!Object.values(g).every(Number.isFinite)||!(g.stance>.35&&g.stance<1&&g.reach>0&&g.push>0&&
       g.strike>=0&&g.base>0&&g.compression>=0&&g.spread>=0&&g.curl>0))
    throw Error('Check the stance fraction, sole angles and body height')
  if(plan.length<6)throw Error('Include at least two approach and exit prints')
  const steps=plan.map((q,i)=>{
    const b=plan[i+1],prev=plan[i-1]
    if((q.side!=='left'&&q.side!=='right')||![q.t,q.s,q.h,q.lane,q.leap??0,q.yaw??0,q.spread??0].every(Number.isFinite)||q.leap!==undefined&&q.leap<=0||
      q.spread!==undefined&&q.spread<0||prev&&(!(prev.t<q.t&&prev.s<q.s)||prev.side===q.side))
      throw Error('Alternate feet and increase both time and distance at each landing')
    const side=sign(q.side),spread=q.spread??g.spread,pad=path(q.s,q.lane+side*spread,q.h)
    const length=(b?.t??q.t+10)-q.t
    const rise=(b?.h??q.h)-q.h
    const climbing=clamp(rise/.62)
    const leaving=q.leap?Math.min((prev?q.t-prev.t:10)*g.stance,.43*length):length*g.stance
    const release=q.t+leaving,full=q.t+.211*leaving,roll=q.t+leaving*(q.leap?.452:.46)
    const push=g.push+(q.leap?8:0)+climbing*4
    const strike=g.strike*(prev?.leap?1.36:1-.78*climbing)
    const yaw=pad.yaw+(q.yaw??side*4)
    const drop=clamp(((prev?q.h-prev.h:0)+Math.max(0,rise))/.62)
    const pickup=q.h+g.base-drop*.28
    const reach=g.reach+(prev?.leap?.244:0)-.108*drop
    return {...q,i,spread,sideSign:side,pad:pad.p,length,rise,climbing,release,full,roll,push,strike,yaw,pickup,reach}
  })
  type Print=typeof steps[number]
  const travel:Marks=[],level:Marks=[],lift:Marks=[],lane:Marks=[],rhythm:Marks=[],weight:Marks=[]
  for(const q of steps){
    const {t,s,i,length,release,rise,leap,sideSign,pickup,climbing}=q
    travel.push([t,s-q.reach])
    lane.push([t,q.lane])
    level.push([t+.2*length,q.h])
    const span=release-t
    const impact=steps[i-1]?.leap
    const preload=leap?.208:impact?.119:0
    const bottom=pickup-g.compression-preload+.095*climbing
    lift.push([t,pickup],[t+span*.388,bottom])
    if(leap){
      const up=q.h+g.base+.104
      const end=steps[i+1]?.pickup??pickup
      const flight=t+length-release
      const apex=(up+end)/2+leap
      // Sample the ballistic arc up to the weight change on landing.
      for(const u of [0,.125,.25,.375,.5,.625,.75,.875]){
        lift.push([release+flight*u,lerp(up,end,u)+4*leap*u*(1-u)])
      }
      rhythm.push([t,i],[release,i+.538],[release+flight*.58,i+.846])
      if(!(apex>pickup))throw Error('Raise the apex above takeoff')
    }else{
      lift.push([t+length*.841,pickup+g.rebound+rise*.958])
      rhythm.push([t,i])
    }
    weight.push([t+span*.313,sideSign*g.sway*(leap?1.24:1)])
  }
  const sAt=(t:number)=>cue(t,...travel),laneAt=(t:number)=>cue(t,...lane)
  const height=(t:number)=>cue(t,...lift)
  const mark=(t:number)=>path(sAt(t),laneAt(t),cue(t,...level))
  const onSole=(q:Print,space:Placement,angle:number)=>rock({
    under:space.local(q.pad),yaw:wrapAngle(q.yaw-space.yaw)
  },angle)
  function foot(t:number,a:Print,space:Placement):Foot{
    const {release,roll,full,push,strike}=a
    if(t<=release){
      const angle=cue(t,[a.t,-strike],[full,0],[roll,0],[release,push])
      return shoe(onSole(a,space,angle),false)
    }
    const k=steps[a.i+1]!,b=steps[a.i+2]!
    const start=onSole(a,space,push),stop=onSole(b,space,-b.strike)
    const launch=shoe(start,true).ankle,touch=shoe(stop,true).ankle
    const span=b.t-release,u=(t-release)/span,side=a.sideSign
    const ankleKeys:Marks=[],z:Marks=[],angles:Marks=[]
    const key=(time:number,along:number,y:number,pitch:number)=>{
      z.push([time,sAt(time)+along])
      ankleKeys.push([time,y])
      angles.push([time,pitch])
    }
    const A=path(a.s,a.lane+side*a.spread,a.h),B=path(b.s,b.lane+side*b.spread,b.h)
    key(release,a.s-sAt(release)+A.local(space.world(launch))[2],launch[1]+space.p[1],push)
    const low=g.curl-2.26
    if(a.leap){
      // Trailing heel. Stay back at takeoff and fold as the hip rises.
      const air=k.t-release
      for(const [f,d,y,p] of [[.16,-2.087,2.483,78],[.43,-2.121,1.92,94],[.69,-1.918,1.758,98],[1,-1.535,1.919,81]] as const){
        const at=release+f*air
        key(at,d,height(at)-y+low*.53,p)
      }
      key(k.t+span*.105,-.541,k.h+1.65+low*.47,55)
      key(b.t-span*.112,.941,b.h+.747,9)
    }else if(k.leap){
      // Leading knee drives up before the lower leg opens.
      const air=b.t-k.release
      key(k.t-.22,-1.993,a.h+g.curl-.524,84)
      key(k.t+2.77,-1.145,a.h+g.curl+.086,87)
      key(k.release,.414,height(k.release)-1.793,55)
      for(const [f,d,y,p] of [[.27,.721,1.652,48],[.54,1.188,1.793,33],[.8,1.69,2.351,4],[.929,1.506,2.812,-7]] as const){
        const at=k.release+f*air
        key(at,d,height(at)-y+low*.44,p)
      }
    }else{
      const r=clamp((b.h-a.h)/1.26),top=g.curl
      const factor=blend(1,.88,r)
      key(release+span*.208,-2.053*factor,a.h+top-.565+r*.468,81)
      key(release+span*.413,-1.462*factor,a.h+top+r*.613,86)
      key(release+span*.653,-.002,b.h+1.566+low*.61,56)
      key(release+span*.866,.993,b.h+.667+low*.19,6)
    }
    key(b.t,b.s-sAt(b.t)+B.local(space.world(touch))[2],touch[1]+space.p[1],-b.strike)
    const lift=cue(t,...ankleKeys),angle=cue(t,...angles)
    const yaw=lerp(start.yaw,start.yaw+wrapAngle(stop.yaw-start.yaw),u*u*(3-2*u))
    const frame=spin([yaw,angle,0])
    const s=cue(t,...z),sideStep=lerp(a.lane,b.lane,u*u*(3-2*u))
    const curve=path(s,sideStep+side*(lerp(a.spread,b.spread,u*u*(3-2*u))+.148*Math.sin(Math.PI*u)**2),lift)
    const ankle=space.local(curve.p)
    // Match both endpoints, including the yaw and lane offset of the boot.
    const endpoint=(i:number,q:Print,p:V)=>{
      const r=space.local(path(z[i]![1],q.lane+side*q.spread,ankleKeys[i]![1]).p)
      return sub(p,r)
    }
    const fitted=add(add(ankle,endpoint(0,a,launch),(1-u)**2),endpoint(z.length-1,b,touch),u*u)
    // Sweep the recovering boot around the standing cuff. Measure in the
    // course frame. The two-foot width includes leather and the rolled
    // edge. Fade at both ends with zero derivative to preserve the prints.
    const across=sub(fitted,space.local(k.pad))
    const need=.232+.337+.042-side*across[0]
    const soft=(d:number)=>d<-.052?0:d>.052?d:(d+.052)**2/.208
    const room=soft(need)-soft(need-.172)
    const pass=Math.exp(-((across[2]/1.04)**2))*Math.sin(Math.PI*u)**2
    const center=add(add(fitted,[side,0,0],room*pass),frame.y,-sole.ankle)
    return shoe({center,yaw,frame,angle,contact:undefined},true)
  }
  const at=(t:number)=>{
    if(!Number.isFinite(t))throw Error('Choose a finite time on the course')
    const end=steps.findIndex(x=>x.t>t),i=(end===-1?steps.length:end)-1
    if(i<1||i>steps.length-3)throw Error('Leave two extra prints at each end of the running plan')
    const last=steps[i]!,other=steps[i-1]!,next=steps[i+1]!
    const place=mark(t),lead=foot(t,last,place),trail=foot(t,other,place)
    const feet=last.side==='left'?{left:lead,right:trail}:{left:trail,right:lead}
    const phase=cue(t,...rhythm),wave=(lag=0)=>steps[0]!.sideSign*Math.cos((phase+lag)*Math.PI)
    const root:V=[cue(t,...weight),height(t)-place.p[1],0]
    const reach=last.leap?clamp((t-last.release)/(next.t-last.release)):0
    const air=Math.sin(reach*Math.PI)
    return {t,s:sAt(t),lane:laneAt(t),place,root,feet,last,other,next,phase,wave,air,reach}
  }
  return {steps,at,sAt,laneAt,mark,height}
}
export type Run=ReturnType<typeof stride>
export type Motion=ReturnType<Run['at']>
