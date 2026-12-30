import {lerp,clamp01,smooth} from './score'
export type Blocking={response:'together'|'handoff'|'late',field:'keep'|'thirds'|'margins'}
/** Return the respondent's local time in the unedited performance.
 * A leader keeps the original clock. Release after the focal beat. */
export function listen(frame:number,opening:number,climax:number,exit:number,rule:Blocking){
 if(!(opening<climax&&climax<exit))throw Error('The response needs room to read')
 if(frame<=opening||frame>=exit||rule.response==='together')return frame
 const delay=rule.response==='late'?.61:.085
 const begin=lerp(climax,exit,delay)
 const t=clamp01((frame-begin)/(exit-begin))
 return lerp(opening,exit,lerp(t,smooth(t),.46))
}
/** Place one focal point per actor. Return the signed translations so
 * nested parts and props can travel with their actor. Use the layout
 * pose as the reference. Recomputing every frame would erase the acting. */
export function separation(width:number,eyes:[number,number],rule:Blocking){
 if(!Number.isFinite(width)||width<=0||!eyes.every(Number.isFinite))throw Error('Invalid field')
 const part=rule.field==='thirds'?1/3:1/6
 const left=eyes[0]<=eyes[1]?part:1-part
 return eyes.map((x,i)=>rule.field==='keep'?0:(i?1-left:left)*width-x) as [number,number]
}
