/** Spacing for the small marks on a hand. Evaluate in pen widths so
 * that resampling one SVG at two resolutions gives the same result.
 * Keep the actual fingers, touch points, silhouette and overlap edges.
 * Only interior construction details may recede. */
import type {Board,Mark} from './board'
import {clamp} from './space'
import {lineUnit} from './line-weight'

const digits={thumb:.132,index:.102,middle:.106,ring:.098,little:.086,palm:.106}
const detail=/^((?:left-arm-hand-|right-arm-hand-)?)(thumb|index|middle|ring|little|palm)-(crease|bed|nail|cord)$/
function release(value:number,start:number,end:number){
  const t=clamp((value-start)/(end-start))
  return t*t*(3-2*t)
}
/** Drawing convention established by inspecting separate ink layers.
 * A joint fold is legible earlier than a second fold or a nail edge.
 * A cut through the palm is longer than either. These breakpoints are
 * hand tuned, separate from the measured pen-width policy. */
export function detailPressure(across:number,kind:string,secondary=false){
  if(kind==='palm')return .24+.76*release(across,1.8,9.5)
  if(kind==='cord')return release(across,4.5,15)
  if(kind==='nail')return release(across,8.5,21)
  if(kind==='bed'||secondary)return release(across,11.5,23)
  return release(across,6,17)
}
export function handPressure(board:Board,mark:Mark) {
  if(mark.layer!=='ink'||mark.fill||mark.load||!mark.space)return 1
  const match=detail.exec(mark.id)
  if(!match)return 1
  const [,prefix,digit,kind]=match
  const wrist=board.attachments.get(mark.owner)?.get(prefix+'wrist')
  if(!wrist)return 1
  const {cam,options}=board
  const depth=mark.space[Math.floor(mark.space.length/2)]!.depth
  const projected=cam.ortho?2/cam.view.span:cam.lens.focal/Math.max(depth,cam.lens.near)
  const width=projected*wrist.scale*digits[digit as keyof typeof digits]
  const pressure=detailPressure(width/(lineUnit*options.weight),digit==='palm'?'palm':kind!,mark.pen==='thin')
  return pressure<.025?0:pressure
}
