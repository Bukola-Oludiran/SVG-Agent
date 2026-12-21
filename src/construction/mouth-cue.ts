/** Mouth controls only. Each row is an independent, editable treatment
 * of five acting cues. The rotations belong to the drawing, never to
 * these rules. */
export const mouthCues=['calm','focus','laugh','startle','worry'] as const
export type MouthCue=typeof mouthCues[number]
export const cueOptions={
 span:{
   common:[1,1,1,1,1],compact:[.81,.81,.81,.81,.81],
   acting:[.745,.728,.863,.81,.752],wide:[.904,.924,.954,1.074,.962],
   tense:[.786,.652,.947,.984,.689],
 },
 opening:{
   simple:[.1,.225,.77,.612,.22],murmur:[.045,.086,.674,.45,.12],
   spoken:[.177,.347,.875,.73,.306],sing:[.238,.498,.968,.962,.394],
   contrast:[.01,.107,.984,.884,.168],
 },
 height:{neutral:0,high:.016,low:-.016,middle:-.008},
 projection:{neutral:0,back:-.015,light:-.0075,forward:.011},
 corners:{calm:.71,neutral:1,drawn:1.22},
} as const
export type MouthRule={ [K in keyof typeof cueOptions]:keyof typeof cueOptions[K] }
export const seedMouth:MouthRule={span:'common',opening:'simple',height:'neutral',projection:'neutral',corners:'neutral'}
export function mouthControls(cue:MouthCue,rule:MouthRule) {
 const i=mouthCues.indexOf(cue)
 if(i<0)throw Error('Unknown mouth cue '+cue)
 return {
   mouth:cueOptions.opening[rule.opening][i]!,
   smile:[.27,-.069,.915,.012,-.419][i]!,
   purse:[.09,.31,0,.391,.174][i]!,
   mouthTilt:0,
   planes:{mouthWidth:cueOptions.span[rule.span][i]!,
           mouthLevel:cueOptions.height[rule.height],muzzle:cueOptions.projection[rule.projection],
           cornerLift:cueOptions.corners[rule.corners]},
 }
}
