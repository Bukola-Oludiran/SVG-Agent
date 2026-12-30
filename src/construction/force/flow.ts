import {z} from 'zod'
import type {Pose,Side} from '../pose'
import {type V,mix,sub,norm,dist,dot,clamp,spline} from '../space'

export const routes=['left-bow','right-bow','left-to-right','right-to-left'] as const
export const routeSchema=z.enum(['auto',...routes])
export type Route=z.output<typeof routeSchema>
const alternate=(k:Side)=>k==='left'?'right':'left'
const axis=(k:Side)=>k==='left'?1:-1

/** The four readings are alternative sweeps through the same masses.
 * Left / right always mean the subject's side. A sweep is not a spline
 * through every joint. A contact adds a second, shorter direction. */
export function forceFlow(pose:Pose,choice:Route='auto',primary?:Side){
  const {joints:j,dimensions:s,limbs}=pose
  const pad=s.bearing,seat=pad?.kind==='seat'
  const leg:Side=primary??(s.support==='right'||s.support==='left'?s.support:
    limbs.left.leg.bend<=limbs.right.leg.bend?'left':'right')
  const hip:Side=pad?.kind==='palm'&&pad.use!=='touch'?alternate(pad.side):leg
  const bow=Math.abs(s.forward)>26&&Math.abs(s.twist)<12&&!pad
  const auto=bow?(hip==='left'?'left-bow':'right-bow'):(hip==='left'?'right-to-left':'left-to-right')
  const route=choice==='auto'?auto:choice
  const upper:Side=route.startsWith('left')?'left':'right'
  const lower:Side=route.endsWith('bow')?upper:alternate(upper)
  const ribs=pose.chest.point([axis(upper)*pose.ribSpan*.249,.023,.157*s.build])
  const basin=pose.basin.point([axis(lower)*s.hips*.297,.11,.19*s.build])
  const crest=mix(basin,j[lower+'Hip']!,.27)
  const end=seat?pad.at:j[leg+'Heel']!
  const routePoints=[j.crown!,mix(j.neck!,ribs,.36),ribs,crest,
    ...(seat?[]:[mix(j[leg+'Knee']!,mix(crest,end),.305)]),end]
  const elbow=pad?.kind==='palm'?limbs[pad.side].arm:undefined
  const arm=pad?.kind==='palm'&&elbow?[j.ribcage!,elbow.root,elbow.joint,elbow.tip,pad.at]:[]
  const foot=alternate(leg)
  const fork=seat?[j.pelvis!,j[leg+'Knee']!,j[leg+'Ball']!]:
      [crest,j[foot+'Hip']!,j[foot+'Knee']!,j[foot+'Ball']!]
  const through=spline(routePoints,10,false,.964)
  const branch=arm.length?spline(arm,8,false,.791):[]
  const destination=seat?'seat':leg+'Heel'
  return {route,upper,lower,leg,destination,through,branch,secondary:spline(fork,7,false,.756),
    turns:routePoints,loading:pad?.use==='support'||pad?.use==='drive'}
}
/** Pressure accents are a graphic convention. Return distance and
 * turning information, never physical units of force. */
export function turnAccents(path:V[]){
  const intervals=path.slice(1).map((p,i)=>dist(p,path[i]!))
  const length=intervals.reduce((x,y)=>x+y,0)
  return path.map((q,i)=>{
    const a=path[i-1],b=path[i+1],inner=a&&b&&dist(a,q)>1e-8&&dist(b,q)>1e-8
    const change=inner?Math.acos(clamp(dot(norm(sub(q,a)),norm(sub(b,q))),-1,1))/Math.PI:0
    return {at:q,progress:length?intervals.slice(0,i).reduce((x,y)=>x+y,0)/length:0,turn:change}
  })
}
