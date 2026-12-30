/** A Song for Six · IX. Animatic and cut list.
 * The clock starts at the last exposure of The Last Passenger.
 * No jump in screen direction at the hand or the little whale. */
export const title='The Weight of a Star'
export const range={start:1,end:1440,fps:30}
export const cuts=[
  [1,'beacon','The light on the whale’s back comes loose.'],
  [91,'pursuit','Pip banks with the falling light. The express passes beneath them.'],
  [187,'spectacles','Ama picks up a reflection. She turns first.'],
  [262,'signal','Oru follows Ama’s hand to the signal lantern.'],
  [352,'glass','A star goes through the glass. The lamp strains at its catches.'],
  [443,'spring','Oru measures the fall. The two clips part.'],
  [494,'catch','Stay on the entire figure through first contact, the extra step and the return swing.'],
  [637,'palm','The six pads hold. The glove shakes under the load.'],
  [705,'secret','A tail moves behind the glass. A small eye opens.'],
  [805,'answer','Ama knows who is calling. Oru makes up her mind.'],
  [928,'lift','A dip, then the legs drive the lift. The lantern opens.'],
  [1054,'breach','The whale clears the glass. Resistance vanishes.'],
  [1144,'breath','Oru catches her breath. Ama follows the calf up.'],
  [1231,'ascent','The calf swims up through a school of six.'],
  [1321,'home','The two whales turn into the same current. The beacon shines again.']
] as const
export function shot(t:number){return [...cuts].reverse().find(([a])=>t>=a)!}
export const contact=528, escape=1071
export const study={first:477,last:656,fps:range.fps}
