/** Sample a validated take without changing the drawing on either side of it. */
import type {MouthCue,VoiceTake} from '../../film/voice'

export type Line=Pick<VoiceTake,'frames'|'cues'> & {first:number}
type Shape=MouthCue['shape']
export type Speech={shape:Shape,before:Shape,after:Shape}

export function speechAt(line:Line,frame:number):Speech|undefined{
  const t=frame-line.first
  if(t<0||t>=line.frames)return
  const {cues}=line
  let index=0
  while(cues[index+1]&&cues[index+1]!.frame<=t)index++
  const now=cues[index]!,next=cues[index+1]
  const before=t===now.frame?cues[index-1]?.shape??'rest':now.shape
  const after=t+1===line.frames?'rest':t+1===next?.frame?next.shape:now.shape
  return {shape:now.shape,before,after}
}

type Jaw={mouth:number,purse:number,smile:number,acting:{stretch:number}}
type Control=[opening:number,purse:number,stretch:number]
const mouth:Record<Exclude<Shape,'rest'>,Control>={
  teeth:[.176,.025,.671],open:[.54,.063,.138],
  round:[.298,.513,-.427],seal:[0,.094,-.12]
}

/** Only the jaw and lips borrow the adjacent sounds. Protect a short B or P. */
export function articulate<T extends Jaw>(pose:T,speech?:Speech):T{
  if(!speech||speech.shape==='rest')return pose
  const {shape,before,after}=speech
  const base:Control=[pose.mouth,pose.purse,pose.acting.stretch]
  const read=(s:Shape)=>s==='rest'?base:mouth[s]
  const control=(i:0|1|2)=>{
    if(shape==='seal')return mouth.seal[i]
    return read(before)[i]*.267+mouth[shape][i]*.504+read(after)[i]*.229
  }
  return {...pose,mouth:control(0),purse:control(1),smile:pose.smile*(shape==='round'?.264:.624),
    acting:{...pose.acting,stretch:control(2)}}
}
