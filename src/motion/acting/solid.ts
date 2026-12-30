import {type P,type V,frame} from '../../construction/space'
export type SolidRule={form:'symbol'|'parallel'|'perspective',overlap:'listed'|'depth'}
export type ViewPlane={yaw:number;pitch:number;distance:number}
/** Coordinates in the part's SVG drawing plane. Positive relief comes
 * out of the page. Keep x/y offsets tied to the local pivot while the
 * drawing turns. Relief and focal distance share the same units. */
export function section(view:ViewPlane,rule:SolidRule){
 const {yaw,pitch,distance}=view
 if(![yaw,pitch,distance].every(Number.isFinite)||distance<=0)throw Error('Invalid drawing plane')
 const base=frame([0,0,0],[yaw,pitch,0])
 function point([x,y,z]:V){
   const q=base.point([x,-y,z])
   const k=rule.form==='perspective'?distance/(distance-q[2]):1
   if(!(k>0&&Number.isFinite(k))||!q.every(Number.isFinite))throw Error('Section touches or crosses the lens')
   const xy:P=rule.form==='symbol'?[x,y]:[q[0]*k,-q[1]*k]
   return {xy,z:q[2],k}
 }
 /** For distinct overlapping plates. Split intersecting surfaces into
  * patches at crossings before sorting. */
 function order<T>(layers:T[],at:(t:T)=>V){
   if(rule.overlap==='listed')return layers.slice()
   return layers.map((v,i)=>({v,i,z:point(at(v)).z})).sort((a,b)=>a.z-b.z||a.i-b.i).map(x=>x.v)
 }
 return {point,order}
}
