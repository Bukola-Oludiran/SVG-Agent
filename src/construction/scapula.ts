/** Rigid scapula against the posterior trunk. Construct the inferior
 * angle on a transverse arc, then seat the medial end of the spine by
 * rotating about the line from the acromion to the inferior angle.
 * The numerical clearances below are choices for the mannequin. */
import {type V,add,sub,length,dot,cross,lerp,turn,clamp,rad,X,Y} from './space'
import type {TrunkSections} from './trunk-sections'

export type Back={sections:TrunkSections;height:number}
export function scapulaSeat(back:Back,sign:number,build:number,anchor:V,tip:V,spine:V,upper:V,
   lift:number,forward:number,extra:number){
   const {sections,height}=back,k=lerp(1,build,.47),rise=anchor[1]-.122
   const arc=clamp(26+41*lift+20*forward*(1-lift**1.25)+extra*5,11,70)
   const side=Math.sin(arc*rad)**.93,deep=Math.cos(arc*rad)**.94
   const radius=length(tip)
   const up=(t:number,x:number)=>rise*clamp((t-.79)*4.2)*Math.min(1,Math.abs(x))
   const station=(t:number)=>clamp(t,.409,1.108)
   // Match a point on the back to the true length of the outer edge.
   // This changes the vertical station without stretching the triangle.
   let t=station(1+(anchor[1]+tip[1])/height),goal=tip
   for(let i=0;i<6;i++){
     const {width,depth,shift}=sections(t)
     const x=sign*side*.928*width*k-anchor[0]
     const z=shift-deep*.928*depth-anchor[2]
     const y=-Math.sqrt(Math.max(.1,radius**2-x*x-z*z))
     goal=[x,y,z]
     t=station(1+(anchor[1]+y-up(t,side))/height)
   }
   const axis=cross(tip,goal),s=length(axis)
   const swing=Math.atan2(s,dot(tip,goal))/rad
   const hinge=s<1e-8?(Math.abs(tip[0])<.7?cross(tip,X):cross(tip,Y)):axis
   const align=(v:V)=>turn(v,hinge,swing)
   // Invert the transverse section at a landmark. A value of one
   // means contact with the skin. Reserve room for the muscle layer.
   const surface=([x,y,z]:V)=>{
     let t=station(1+y/height),lateral=0,posterior=0
     for(let i=0;i<5;i++){
        const q=sections(t)
        lateral=Math.abs(x)/(q.width*k)
        posterior=(q.shift-z)/q.depth
        t=station(1+(y-up(t,lateral))/height)
     }
     return Math.hypot(lateral**(1/.93),Math.abs(posterior)**(1/.94))
   }
   const root=align(spine),top=align(upper)
   const depth=(a:number)=>surface(add(anchor,turn(root,goal,a)))
   // When shrugging, the section narrows faster at the superior angle.
   // Let the upper corner govern the final part of a strong shrug.
   const miss=(a:number)=>{
     const u=depth(a)-.89,v=surface(add(anchor,turn(top,goal,a)))-.964
     return .5*(u+v+Math.hypot(u-v,.006))
   }
   let roll=0
   for(let i=0;i<5;i++){
     const r=miss(roll)
     if(Math.abs(r)<1e-6)break
     const slope=(miss(roll+.17)-r)/.17
     const step=clamp(-r*slope/(slope*slope+.000003),-11,11)
     roll=clamp(roll+step,-26,26)
   }
   const rotate=(v:V)=>turn(align(v),goal,roll)
   const metrics=()=>{
     const low=rotate(tip),high=rotate(upper)
     const v=sub(low,high)
     return {
       arc,roll,swing,
       border:Math.atan2(sign*v[0],-v[1])/rad,
       tip:surface(add(anchor,low)),spine:depth(roll),upper:surface(add(anchor,high)),
     }
   }
   return {rotate,metrics}
}
