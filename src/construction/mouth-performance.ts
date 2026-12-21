import {type MouthCue,type MouthRule,mouthControls} from './mouth-cue'
/** Validation winner from the turned-face study. Use the evaluation
 * report to decide where these optional acting cues fit. */
export const fittedMouth:MouthRule={span:'tense',opening:'sing',height:'low',projection:'back',corners:'drawn'}
export const fittedMouthControls=(cue:MouthCue)=>mouthControls(cue,fittedMouth)
