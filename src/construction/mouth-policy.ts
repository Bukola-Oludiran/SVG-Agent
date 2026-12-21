import {measureMouth,divided,type MouthPolicy,type HeadLandmarks} from './mouth-locator'
// Kept for replay. The lateral correction lost on separate drawings.
export const mouthPolicy:MouthPolicy={down:'third',across:'far',triangle:'none'}
export const locateMouth=(data:HeadLandmarks,policy:MouthPolicy=divided)=>measureMouth(data,policy)
