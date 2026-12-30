/** A turned part in a local orthographic drawing. XY is the face, Y down,
 * positive Z points out of it. The near half of a bore is the far half of
 * its outer cylinder. Work in space even when the projected face vanishes. */
import {type P,type V,range} from '../space'

export type Project=(p:V)=>P
type Drum={lo:number,hi:number,r:number}
const cross=([x,y]:P,[u,v]:P)=>x*v-y*u
const tag=([x,y]:P)=>x.toFixed(3)+' '+y.toFixed(3)
const polygon=(pts:P[])=>'M'+pts.map(tag).join('L')+'Z'

export function turning(project:Project){
  const [cx,cy]=project([0,0,0])
  const axis=(v:V):P=>{
    const [x,y]=project(v)
    return [(x-cx)/100,(y-cy)/100]
  }
  const a=axis([100,0,0]),b=axis([0,100,0]),c=axis([0,0,100])
  const scale=Math.max(Math.hypot(...a),Math.hypot(...b),Math.hypot(...c))
  const det=cross(a,b)
  // The two transverse cofactors give the facing radius. Crossing the
  // rim changes the visible cap, never the near side of the cylinder.
  const centre=Math.atan2(-cross(a,c),-cross(c,b))
  const circle=(r:number,angle:number,z:number)=>project([r*Math.cos(angle),r*Math.sin(angle),z])
  const matrix=(z:number)=>'matrix('+[...a,...b,...project([0,0,z])].map(k=>k.toFixed(8)).join(' ')+')'
  const front=det>=0
  const edge=Math.abs(det)<1e-7*scale*scale
  const level=Math.hypot(...c)<scale*1e-7
  return {circle,matrix,front,edge,level,centre,scale,project}
}
export type Turning=ReturnType<typeof turning>

export function wall(view:Turning,s:Drum,inside=false){
  if(view.level)return ''
  const mid=view.centre+(inside?Math.PI:0)
  return panel(view,s,[mid-Math.PI/2,mid+Math.PI/2])
}

export function panel({circle}:Turning,{r,lo,hi}:Drum,[a,b]:P){
  const count=Math.max(2,Math.ceil(Math.abs(b-a)*32))
  const arc=(z:number)=>range(count+1,i=>circle(r,a+(b-a)*i/count,z))
  return polygon([...arc(lo),...arc(hi).reverse()])
}
