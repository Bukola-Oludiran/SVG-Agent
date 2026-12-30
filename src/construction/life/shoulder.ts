/** Wrist-driven motion of the collar and socket. Angles here use the
 * upper spine, not world up, so the same gesture also works lying down.
 * The regression estimates changes, preserving each captured starting pose. */
import {type V,rad,add,sub,cross,dot,mul,length,clamp,perpendicular} from '../space'
import {reachChain} from '../pose'
import {type LifeCues,type LifeSide,safe} from './cues'
import coefficients from './rhythm.json' with {type:'json'}

export type ShoulderMode='fixed'|'follow'|'brace'
export function shoulderPivot(pose:LifeCues,side:LifeSide){
  const p=pose.points
  const collar=p[side+'Collar']!,blade=p[side+'Scapula']!
  const joint=p[side+'Shoulder']!,wrist=p[side+'Wrist']!
  const y=safe(sub(p.neck!,p.chest!))
  const x=perpendicular(y,sub(p.leftCollar!,p.rightCollar!)),z=cross(x,y)
  const out=mul(x,side==='left'?1:-1)
  const fromBase=sub(blade,collar),fromBlade=sub(joint,blade)
  const [upper,lower]=pose.lengths[side==='left'?'leftArm':'rightArm']
  const span=upper+lower
  function action(point:V){
    const q=sub(point,collar)
    const project=(v:V)=>clamp(dot(q,v)/span,-1.45,1.45)
    const a=project(out),b=project(y),c=project(z),r=Math.hypot(a-.29,b,c)
    return [b,c,a,Math.max(b+.25,0),r,b*c,b*b,c*c]
  }
  const start=action(wrist)
  function rotate(d:V,lift:number,reach:number){
    // A rotation about a local axis keeps both measured spans exact.
    const pos=dot(d,out),up=dot(d,y),forward=dot(d,z)
    const phi=Math.atan2(up,Math.hypot(pos,forward))+lift
    const psi=Math.atan2(forward,pos)+reach
    const dir=add(mul(out,Math.cos(psi)),z,Math.sin(psi))
    return mul(add(mul(dir,Math.cos(phi)),y,Math.sin(phi)),length(d))
  }
  function manual(base:[number,number]=[0,0],socket:[number,number]=[0,0]){
    const blade=add(collar,rotate(fromBase,base[0]*rad,base[1]*rad))
    return {blade,joint:add(blade,rotate(fromBlade,socket[0]*rad,socket[1]*rad))}
  }
  // For a planted hand, stop at the first reach limit on the path.
  // A very folded source arm can already hit the bend limit. In that
  // case allow only changes which do not increase the original gap.
  function planted(base:[number,number],socket:[number,number]){
    const tolerance=reachChain(joint,wrist,blade,upper,lower).residual+1e-8
    const sample=(t:number)=>{
      const a:[number,number]=[t*base[0],t*base[1]]
      const b:[number,number]=[t*socket[0],t*socket[1]]
      const next=manual(a,b)
      const residual=reachChain(next.joint,wrist,next.blade,upper,lower).residual
      return {...next,fraction:t,collar:a,socket:b,residual}
    }
    let best=sample(0)
    for(let step=1;step<=16;step++){
      const current=sample(step/16)
      if(current.residual<=tolerance){best=current;continue}
      let hi=current.fraction
      for(let j=0;j<28;j++){
        const trial=sample((hi+best.fraction)*.5)
        if(trial.residual<=tolerance)best=trial
        else hi=trial.fraction
      }
      break
    }
    return best
  }
  function at(point:V,mode:ShoulderMode='follow'){
    if(mode==='fixed'||(mode==='follow'&&length(sub(wrist,point))<1e-10))return {blade,joint}
    const end=action(point)
    const angle=(k:number,limit:number)=>clamp(coefficients.reduce((sum,row,i)=>
      sum+(end[i]!-start[i]!)*row[k]!,0),-limit,limit)
    // A brace is an explicit direction from the artist. Let the line
    // of support raise the joint, with extra clearance for the neck.
    // The reference clips do not supply force measurements.
    const load=mode==='brace'?clamp(dot(safe(sub(joint,point)),y)):0
    const reach=load*dot(safe(sub(point,joint)),z)
    const arm=rotate(fromBase,angle(0,.54)+load*.152,angle(1,.53)+.52*reach)
    const tip=rotate(fromBlade,angle(2,.95)+load*.262,angle(3,.84)+.848*reach)
    const next=add(collar,arm)
    return {blade:next,joint:add(next,tip)}
  }
  return {collar,blade,joint,wrist,upper,lower,at,manual,planted}
}
