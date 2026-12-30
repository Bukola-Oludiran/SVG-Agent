import type {Action} from '../block.mts'
import {characterDesign,type Design} from '../../../src/motion/acting/appeal.ts'
export const name='Appeal'
export function apply(rows:Action[],rule:Design){
 // The eyes, swept-back crest and diamond survive a phone-sized review.
 // Drop the extra gold scratches and the smallest freckles.
 const design=characterDesign(147,rule)
 for(const d of rows){
   d.e.shape=design.emphasis
   d.e.detail=design.detail
   d.intensity=design.emphasis
 }
}
