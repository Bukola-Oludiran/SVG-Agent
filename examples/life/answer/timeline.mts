/** The fourth chapter of A Song for Six. Film rows are one-based. */
import {z} from 'zod'
import {cue,type Marks} from '../../../src/construction/winding/timing.ts'
import {ease} from '../../../src/construction/winding/spring.ts'
import {timing,cameraTrack,type CameraCut,type Viewpoint} from '../../../src/construction/response/take.ts'
export const fps=30,frames=600
export const bells=[24,90,156,222,288,354]
export const lift=193,land=354,free=172
export const beat=(t:number)=>(...k:Marks)=>{
  if(!k.length||k.some(([f],i)=>i>0&&k[i-1]![0]>=f))throw Error('Keep acting keys in increasing order')
  return cue(t,...k)
}
export const blink=(t:number,...times:number[])=>Math.max(...times.map(c=>ease(t,c-3.6,c)-ease(t,c+1,c+5.4)))
export const takeSpec=z.object({
  format:z.literal('six-reaction/v1').default('six-reaction/v1'),
  hold:z.number().int().min(-6).max(13).default(0),
  orbit:z.number().finite().min(-18).max(18).default(0),
  height:z.number().finite().min(-6).max(10).default(0),
  energy:z.number().finite().min(.4).max(1.15).default(1)
}).strict()
export type Take=z.input<typeof takeSpec>
export const alternate:Take={hold:9,orbit:-10,height:-6}
const cut=(id:string,...keys:[number,...Viewpoint][]):CameraCut=>({
  id,start:keys[0]![0],keys:keys.map(([row,...view])=>({row,view}))
})
// The horizontal and vertical centers are measured on the camera plane
// in head units. The camera is never allowed to move a character.
export const cuts=[
  cut('strike',[1,-10,2,3.841,7.471,5.556],[35,-5,2.6,3.571,7.424,5.432],[54,-1,3,3.265,7.36,5.157]),
  cut('listen',[55,20,5,.692,6.651,4.974],[90,22,5.4,.706,6.752,5.127],[101,23,5.1,.677,6.814,5.141],[114,24,5,.614,6.793,5.03]),
  cut('breath',[115,13,5,-3.203,6.805,3.642],[161,16,3,-3.347,6.875,3.436],[174,16,3,-3.345,6.862,3.428]),
  cut('flight',[175,9,4,-.334,6.387,10.931],[193,9,4,-.351,6.59,10.851],[215,7,4,-.582,7.156,10.461],[250,4,4,-1.817,6.734,7.989]),
  cut('offer',[251,17,5,-3.181,6.991,5.487],[275,19,4,-3.327,6.894,5.623],[296,21,3,-3.352,6.776,5.624],[311,22,3,-3.331,6.886,5.662]),
  cut('catch',[312,1,4,-1.513,6.93,7.693],[340,-1,5,-1.541,6.722,7.346],[360,-2,5,-1.538,6.333,7.147],[389,-3,4,-1.539,6.46,6.92]),
  cut('answer',[390,-11,3,-.028,6.621,3.783],[433,-14,4,.237,6.694,3.247],[451,-14,4,.271,6.672,3.203]),
  cut('six',[452,2,5,-1.629,6.639,6.61],[521,-2,3.35,-1.597,6.674,6.473],[600,-4,2.59,-1.466,6.492,7.838])
]
export const lens=cameraTrack(cuts,frames)
export function direction(opt:Take={}){
  const data=takeSpec.parse(opt)
  const response=timing({start:149,arrive:165,depart:183,end:216,delay:data.hold})
  return {data,response}
}
