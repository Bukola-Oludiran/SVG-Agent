/** Place the angle in the local frame of a profile drawing. The
 * baseline runs from the midpoint of the ear to the base of the chin.
 * The perpendicular heads toward the throat. Image y points down. */
import type {P} from './space'
export type JawRule={along:number,below:number}
export const simpleJaw:JawRule={along:1/3,below:.2}
export function jawCorner([x,y]:P,[a,b]:P,{along,below}:JawRule=simpleJaw):P{
 const u=a-x,v=b-y
 if(Math.hypot(u,v)<1e-8)throw Error('Separate the ear from the chin.')
 return [x+u*along-v*below,y+v*along+u*below]
}
