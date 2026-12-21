/** Chapter 8. Make a small first mark for the mouth between two landmarks.
 * Read the axes from the drawing itself so a roll or a change of scale
 * does not move the mark relative to the head. Four 2D inputs only. */
import {z} from 'zod'
import {xy,type P,lerp,distance2} from './space'
export const headLandmarks=z.object({
  eyes:z.tuple([xy,xy]), nose:xy, chin:xy,
}).strict()
export type HeadLandmarks=z.infer<typeof headLandmarks>
export const landmarkOptions={
  down:{third:1/3,short:.285,medium:.385,deep:.43,half:.50},
  across:{third:1/3,near:.185,half:.5,far:.69,chin:1},
  triangle:{none:0,little:.08,quarter:.25,half:.5,full:1},
} as const
export type MouthPolicy={ [K in keyof typeof landmarkOptions]:keyof typeof landmarkOptions[K] }
export const divided:MouthPolicy={down:'third',across:'third',triangle:'none'}
export const equilateral:MouthPolicy={down:'third',across:'third',triangle:'full'}
export function measureMouth(points:HeadLandmarks,rule:MouthPolicy){
  const {eyes:[a,b],nose,chin}=headLandmarks.parse(points)
  const d=distance2(a,b)
  if(d<1e-8)throw Error('Mark two different outer eye corners. Use the profile guide if one eye is hidden.')
  const x=(b[0]-a[0])/d,y=(b[1]-a[1])/d,origin:P=[(a[0]+b[0])/2,(a[1]+b[1])/2]
  const sign=Math.sign((chin[1]-origin[1])*x-(chin[0]-origin[0])*y)
  if(!sign)throw Error('The chin and eye line coincide. Use the side or skull guide for this view.')
  const uv=(q:P):P=>[((q[0]-origin[0])*x+(q[1]-origin[1])*y)/d,((q[1]-origin[1])*x-(q[0]-origin[0])*y)*sign/d]
  const world=(u:number,v:number):P=>[origin[0]+d*(x*u-y*v*sign),origin[1]+d*(y*u+x*v*sign)]
  const n=uv(nose),c=uv(chin)
  const t=landmarkOptions.triangle[rule.triangle]
  const u=lerp(n[0],c[0],landmarkOptions.across[rule.across])
  const v=lerp(n[1],c[1],landmarkOptions.down[rule.down])
  const height=Math.sqrt(3)/2
  return {center:world(u*(1-t),lerp(v,height,t)),unit:d,axis:origin,triangle:world(0,height),
   caution:n[1]<=0||c[1]<=n[1]||Math.abs(n[0])>.75||c[1]<.45||c[1]>2.4}
}
