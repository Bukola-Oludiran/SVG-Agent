/** Each cut owns its lens, never the position of an actor. Film time
 * starts at 1. The bridge is crossed in a continuous stretch of time. */
import {z} from 'zod'
import {cue} from '../../../src/construction/winding/timing.ts'
import {beat,blink} from '../answer/timeline.mts'
import {worldTime} from './route.mts'
export {beat,blink,worldTime}
export const fps=30,frames=750,lift=26
export const takeSpec=z.object({
  format:z.literal('six-passage/v1').default('six-passage/v1'),
  orbit:z.number().finite().min(-14).max(14).default(0),
  height:z.number().finite().min(-8).max(9).default(0),
  energy:z.number().finite().min(.66).max(1.13).default(1),
  bank:z.number().finite().min(-21).max(21).default(0)
}).strict()
export type Take=z.input<typeof takeSpec>
export const alternate:Take={orbit:-13,height:7,bank:16,energy:.74}
// Row, azimuth, elevation, forward offset, height, lateral offset,
// width of field, viewing distance and camera roll. The glove shot
// retains the preceding scene's absolute horizontal and vertical marks.
export type Lens=[number,number,number,number,number,number,number,number]
const shot=(id:string,title:string,...keys:[number,...Lens][])=>({id,title,start:keys[0]![0],keys})
export const cuts=[
  shot('glove','The invitation',
    [1,-4,2.59,-1.466,6.492,0,7.838,24,0],[22,-2.9,2.9,-1.635,6.495,0,7.223,24,0],
    [42,-5.6,4.17,-1.918,6.88,0,7.199,24,0],[70,-8,2.82,-2.29,6.544,0,7.483,24,0]),
  shot('gallery','Out of the gallery',
    [71,33,2.63,1.045,4.452,-.563,13.77,26,1.76],[106,48,1.5,.736,3.754,-.21,17.18,30,0],
    [150,65,-2.5,.642,3.635,-.284,17.06,31,-2]),
  shot('boots','Across the paving',
    [151,69,-1.1,.41,1.337,-1.15,7.75,19,-2.1],[175,72,.42,-1.42,1.44,0,8.454,19,0],
    [208,62,1,-3.157,1.39,.66,6.086,17,1.85]),
  shot('skim','The canal',
    [209,102,22.24,4.899,-.047,11.068,6.556,14,2.543],[231,91,23.18,4.968,-.487,12.297,6.837,15.6,.573],
    [242,88,16,4.979,.66,10.223,8.396,15.8,-.764],[258,79,4.811,3.45,2.491,4.297,12.76,18.1,-2.24],[286,64,2.1,2.1,3.615,.112,19.48,28,-1]),
  shot('look','The last stone',
    [287,19,4,-.54,5.892,.082,9.154,23,-1.5],[325,12,3.178,-.618,5.932,.026,8.282,21,0],
    [356,21,1.563,-.644,5.883,.026,8.943,21,2.781]),
  shot('leap','The missing span',
    [357,53,12,2.035,3.004,0,18.76,33,3.35],[378,61,6.4,1.109,4.211,-.499,18.697,29,1.24],
    [403,71,.28,.856,4.327,-.68,18.683,33,-1.65],[430,68,1.2,.635,4.264,-.63,19.754,34,-2.43],
    [445,66,3,.579,3.36,-.27,17.93,31,-.462]),
  shot('stones','Light underfoot',
    [446,48,14,1.16,3.67,-.38,15.814,29,1.5],[477,53,24,.77,3.474,.099,18.94,33,2.9],
    [504,65,29,.892,3.914,.52,20.5,36,4.012]),
  shot('ascent','Upstream',
    [505,171,13,1.12,3.311,.465,21.634,34,1.151],[548,182,4.2,.934,3.903,-.15,20.92,32,-1.615],
    [584,187,1.33,.577,4.184,-.128,20.46,32,-2.526]),
  shot('above','Above the mist',
    [585,9,-1.85,-.54,6.231,-.26,7.622,24,-.91],[621,-9,-.77,.44,6.24,.033,7.134,21,0],
    [641,-15.65,.966,.827,6.154,.093,7.343,21,.227],[649,-12,1.49,.936,6.175,.09,7.452,21,.727],[667,8,2.51,1.12,5.994,-.338,8.576,23,1.026]),
  shot('gate','Where the river climbs',
    [668,188,3.6,1.424,4.38,.23,19.16,28,-1.25],[706,182,5,2.419,5.328,.051,25.42,34,.684],
    [750,175,7.4,3.25,7.93,-.29,41.48,49,0])
]
export function lens(t:number,edit:Take={}){
  if(!(t>=1&&t<=frames))throw Error('Choose a film row from 1 through '+frames)
  const data=takeSpec.parse(edit)
  const cur=cuts.filter(k=>t>=k.start).at(-1)!
  const view=cur.keys[0]!.slice(1).map((_,i)=>cue(t,...cur.keys.map(q=>[q[0],q[i+1]!] as [number,number]))) as Lens
  if(cur.id==='leap'){
    view[0]+=data.orbit
    view[1]+=data.height
  }
  return {...cur,view,data}
}
