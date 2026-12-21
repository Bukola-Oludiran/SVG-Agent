/** Cut across the trunk through the lower tip of the shoulder blade.
 * A horizontal cut in the rib frame is not a row of the surface mesh.
 * A row of skin inclines as the outer end of the collarbone rises.
 * The arched rib margin also changes height from front to back. */
import {type Pose,type Side} from './pose'
import {torsoModel,ribCage} from './torso'
import {type V,type P,X,Y,Z,dot,sub,length,norm,sample,add} from './space'

export function bladeSection(pose:Pose,side:Side,resolution=80){
  const frame=pose.girdle,cap=pose.limbs[side].cap
  if(!cap)throw Error('Use a figure with a neck or a raised arm for a blade section.')
  if(!Number.isInteger(resolution)||resolution<24||resolution>512)
     throw Error('Use 24 to 512 stations around the section.')
  const lateral=frame.vector(X),axis=frame.vector(Y),forward=frame.vector(Z)
  const tip=cap.blade
  const y=dot(sub(tip,frame.at),axis)
  const center=add(frame.at,axis,y)
  const radial=sub(tip,center)
  const distance=length(radial),unit=norm(radial)
  const top=(point:V):P=>[dot(sub(point,center),lateral),dot(sub(point,center),forward)]
  let complete=true
  const cut=(at:(t:number,u:number)=>V,low:number,high:number)=>{
    const along=(v:V)=>dot(sub(v,center),axis)
    return sample(resolution,u=>{
      let a=low,b=high
      if(along(at(a,u))>0||along(at(b,u))<0)complete=false
      for(let j=0;j<17;j++){
         const t=.5*(a+b)
         if(along(at(t,u))<0)a=t
         else b=t
      }
      return at(.5*(a+b),u)
    })
  }
  const skin=cut(torsoModel(pose).at,.237,1.16),ribs=cut(ribCage(pose).at,0,1)
  // Get the two crossings of a radial line in the back quadrant.
  // Use the same polygons the viewer draws, in head units.
  const outward=(ring:V[])=>{
     const v=top(tip)
     const signed=(p:V)=>{
        const q=top(p)
        return q[0]*v[1]-q[1]*v[0]
     }
     let d=0
     for(let i=1;i<ring.length;i++){
        const a=ring[i-1]!,b=ring[i]!
        const u=signed(a),w=signed(b)
        if(u*w>0||Math.abs(u-w)<1e-12)continue
        const crossing=add(a,sub(b,a),u/(u-w))
        d=Math.max(d,dot(sub(crossing,center),unit))
     }
     return d
  }
  const outer=outward(skin),inner=outward(ribs)
  const clearance={ribs:distance-inner,skin:outer-distance}
  return {center,tip,skin,ribs,top,axis,radial,clearance,
     covered:complete&&inner>0&&clearance.ribs>0&&clearance.skin>0,complete}
}
export type BladeSection=ReturnType<typeof bladeSection>
