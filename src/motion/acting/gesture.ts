import {ramp} from './score'
export type Emphasis={scale:'absent'|'support'|'equal',entry:'together'|'after'|'trailing'}
export type Accent={frame:number;fps:number;cue:number;duration:number;release:number;amplitude:number}
/** An intentional gesture has a start, a place to hold and a release.
 * Output units match the input. Drive attachment physics separately. */
export function gesture({frame,fps,cue,duration,release,amplitude}:Accent,rule:Emphasis){
 if(![frame,fps,cue,duration,release,amplitude].every(Number.isFinite)||fps<=0||duration<=0||release<cue)
    throw Error('Check gesture bounds')
 const span=Math.max(3*fps/24,duration*.68)
 const scale=rule.scale==='support'?.265:rule.scale==='equal'?.98:0
 const center=cue+duration*(rule.entry==='after'?.62:rule.entry==='trailing'?1.56:0)
 const up=ramp(frame,center-.5*span,center+.5*span)
 const down=ramp(frame,release+.19*span,release+1.53*span)
 return amplitude*scale*up*(1-down)
}
