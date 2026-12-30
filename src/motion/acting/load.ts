import {clamp01} from './score'
export type LoadRule={pulse:'rigid'|'sustain'|'impact'|'snap',section:'single'|'paired'}
export interface Impact {frame:number;contact:number;fps:number;load:number;speed:number;compliance:number}
/** The parked shoe only articulates. Put the pulse on a soft pad, tuft
 * or sleeve. Strain is the change in length along the load direction. */
export function loadResponse({frame,contact,fps,load,speed,compliance}:Impact,rule:LoadRule){
 if(![frame,contact,fps,load,speed,compliance].every(Number.isFinite)||fps<=0||load<0||speed<0||compliance<0)
   throw Error('Check the impact clock and material')
 const pressure=Math.min(.23,Math.sqrt(load)*speed*compliance)
 const t=(frame-contact)*24/fps
 const lobe=(u:number)=>Math.sin(Math.PI*clamp01(u))**2
 let strain=0
 if(rule.pulse!=='rigid'){
   const long=rule.pulse==='sustain',fast=rule.pulse==='snap'
   const q=long?.46:fast?1.9:1
   const u=t*q
   const down=u<0?.37*lobe((u+3.5)/3.65):-lobe((u+.28)/4.65)
   const rebound=.251*lobe((u-4.37)/5.12)-.063*lobe((u-9.49)/5.4)
   strain=pressure*(down+rebound)*(fast?1.65:1)
 }
 const height=1+strain
 return {height,width:rule.section==='paired'?1/height:1,amount:-strain,pressure}
}
