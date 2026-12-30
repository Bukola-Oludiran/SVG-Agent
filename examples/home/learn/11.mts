import {type V} from '../../../src/construction/space.ts'
import {section,type SolidRule} from '../../../src/motion/acting/solid.ts'
import {type Lesson,values,rms,engine} from './exercises.mts'
export const lesson:Lesson={
 name:'Solid drawing',kind:'solid',files:engine('solid','../../construction/space','../../film/projection'),
 teaching:'Turn solid sections in depth. Follow the surface with contours, separate the planes, and draw the overlapping plates from back to front.',
 metric:'Check the projected contour against independent pinhole rays. Compare screen positions in radii and check pairwise depth order for partially overlapping plates. Also check that length in space stays constant.',
 seed:{form:'symbol',overlap:'listed'},
 language:{form:{symbol:'Keep the original flat outlines.',parallel:'Rotate the sections with a parallel view.',perspective:'Rotate in depth and project each section through a perspective camera.'},overlap:{listed:'Keep the initial drawing order.',depth:'Draw the back surfaces first. Use the turned depth of the visible regions.'}},
 exercises:[['cuff','barrel','canopy'],['lens','jet'],['wing','pendant']],
 grade(c,rule){
   const j=['cuff','barrel','canopy','lens','jet','wing','pendant'].indexOf(c.family)
   const R=.4*c.scale,D=c.scale*(1.57+.32*c.load)
   const yaw=(c.index%2?1:-1)*(28+4*j+c.angle*.39),pitch=12-c.angle*.65
   const s=section({yaw,pitch,distance:D},rule as SolidRule)
   const a=yaw*Math.PI/180,b=pitch*Math.PI/180
   const camera=([x,y,z]:V)=>{
      const up=y*Math.cos(b)+z*Math.sin(b),back=z*Math.cos(b)-y*Math.sin(b)
      const Z=back*Math.cos(a)-x*Math.sin(a),X=x*Math.cos(a)+back*Math.sin(a)
      return {px:X/(1-Z/D),py:up/(1-Z/D),Z}
   }
   const p:V[]=[[R*.3,0,0],[0,R*.1,R*.24],[-.3*R,-.12*R,0],[0,.06*R,-.28*R]]
   const z=s.order(p,v=>v).map(q=>camera(q).Z)
   let bad=0
   z.forEach((v,i)=>z.slice(i+1).forEach(x=>{if(x<v)bad++}))
   const miss:number[]=[],radii:number[]=[]
   for(let i=0;i<21;i++){
      const q:V=[Math.sin(i*.31)*R,Math.cos(i*.31)*R,0]
      const {px,py}=camera(q),{xy,z,k}=s.point(q)
      miss.push(Math.hypot(px-xy[0],py-xy[1])/R)
      radii.push(Math.hypot(xy[0]/k,xy[1]/k,z)/R-1)
   }
   const error=rms(miss),volume=rms(radii)
   return values(Math.exp(-4*error-2*volume-.37*bad),error<.007&&volume<.005&&bad===0,{error,volume,inversions:bad})
 }
}
