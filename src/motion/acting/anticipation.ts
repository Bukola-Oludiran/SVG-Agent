import {ramp,clamp01} from './score'
export type Preparation={counter:'none'|'coil'|'windup'|'twitch',attention:'onCue'|'lead'|'early'}
export type Intent={frame:number;start:number;duration:number;fps:number;travel:number;weight:number}
/** Counter-move in the units of the driven channel. Travel carries sign.
 * aim schedules a deliberate glance toward the coming point of interest. */
export function anticipate({frame,start,duration,fps,travel,weight}:Intent,rule:Preparation){
 if(![frame,start,duration,fps,travel,weight].every(Number.isFinite)||fps<=0||duration<=0||weight<0)
   throw Error('Check the action clock and load')
 const s=fps/24
 const leadTime=Math.max(4*s,Math.min(10*s,duration*.66))*(.68+.32*Math.sqrt(weight))
 const lead=rule.attention==='onCue'?0:rule.attention==='early'?leadTime*1.95:leadTime*.84
 const aim=ramp(frame,start-lead-1.25*s,start-lead+1.25*s)
 const width=leadTime*(rule.counter==='twitch'?.29:rule.counter==='windup'?1.92:1)
 const amp=rule.counter==='none'?0:rule.counter==='windup'?.46:.157
 const u=clamp01((frame-(start-width))/width)
 const spring=u<.61?ramp(u,0,.61):1-ramp(u,.61,1)
 return {aim,counter:-travel*amp*Math.sqrt(weight)*spring}
}
