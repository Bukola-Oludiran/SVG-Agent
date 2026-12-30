import {type XY,from,offset,rotate,times,clamp01} from './score'
export type ArcChoice={route:'chord'|'bow'|'orbit',clock:'frame'|'distance'}
/** Trace a chord or its circular arc. A positive sweep turns clockwise
 * in an SVG document. Pass progress along the timing chart separately. */
export function swing(a:XY,b:XY,sweep:number,t:number,progress:number,r:ArcChoice):XY{
 if(![...a,...b,sweep,t,progress].every(Number.isFinite)||Math.abs(sweep)>=360)throw Error('Check arc endpoints and sweep')
 const u=clamp01(r.clock==='distance'?progress:t)
 const v=from(b,a),n:XY=[-v[1],v[0]]
 const chord=offset(a,times(v,u))
 if(u===0||u===1||r.route==='chord'||Math.abs(sweep)<1e-5)return chord
 const rad=sweep*Math.PI/180
 if(r.route==='bow')return offset(chord,times(n,-Math.sin(Math.PI*u)*.5*Math.tan(rad/4)))
 const center=offset(offset(a,times(v,.5)),times(n,.5/Math.tan(rad/2)))
 return offset(center,rotate(from(a,center),sweep*u))
}
