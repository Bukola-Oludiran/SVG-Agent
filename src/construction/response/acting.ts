/** Eye lines, lids and asymmetric facial controls for a reaction.
 * Keep the mark on the set through a cut. Each iris has its own pivot. */
import {type V,sub,add,mul,dot,clamp,lerp,norm} from '../space'
import {articulate,type Speech} from '../performance/speech'
import {faceBeat,type Emotion} from '../acting'
import {faceStyle,headSurface} from '../head'
import {captain} from '../life/company'
import {character} from '../life/cast'
import type {Stage} from '../life/model'
import {reverse,apply} from '../handoff/geometry'
import {cue} from '../winding/timing'

export type FaceKey=[row:number,colour:Emotion,amount:number,jaw:number]
export type Beat={time:number,keys:FaceKey[],blink:number,lead?:'left'|'right',focus:V,drop?:number,eyeTravel?:number,levelGaze?:boolean,speech?:Speech}
type Score=ReturnType<typeof faceBeat>
function blendSide(a:NonNullable<Score['acting']>['left'],b:typeof a,k:number){
  return {inner:lerp(a.inner,b.inner,k),arch:lerp(a.arch,b.arch,k),tail:lerp(a.tail,b.tail,k),
    upper:lerp(a.upper,b.upper,k),cheek:lerp(a.cheek,b.cheek,k)}
}
/** Let the jaw lead or trail the rest of the face. Do not swap a set of
 * features at the middle of the transition. A blink moves lids only. */
export function facialPose({time,keys,blink,lead='left',speech}:Beat){
  if(keys.length<2||keys.some(([r,,a,m],i)=>r<=(keys[i-1]?.[0]??0)||!(a>=0&&a<=1&&m>=0&&m<=1)))
    throw Error('Use ordered face keys in the performance range')
  const i=keys.findIndex(v=>v[0]>time)
  const end=i<0?keys.length-1:Math.max(1,i),start=end-1
  const sample=([,emotion,strength]:FaceKey)=>faceBeat({emotion,strength,lead})
  const a=sample(keys[start]!),b=sample(keys[end]!)
  const k=cue(time,[keys[start]![0],0],[keys[end]![0],1])
  const lid=clamp(blink)
  return articulate({
    mouth:cue(time,...keys.map(([r,,,m])=>[r,m] as [number,number])),
    smile:lerp(a.smile,b.smile,k),purse:lerp(a.purse,b.purse,k),
    brow:lerp(a.brow,b.brow,k),browTilt:lerp(a.browTilt,b.browTilt,k),
    mouthTilt:lerp(a.mouthTilt,b.mouthTilt,k),blink:lid,lids:{left:lid,right:lid},
    acting:{left:blendSide(a.acting!.left,b.acting!.left,k),right:blendSide(a.acting!.right,b.acting!.right,k),
      stretch:lerp(a.acting!.stretch,b.acting!.stretch,k)}
  },speech)
}
export function sightLine(v:Stage,mark:V){
  const {seat}=character(v,{},true)
  return mul(reverse(v.head,sub(mark,seat.origin)),1/seat.height)
}
/** The eye stays on the sphere. A pure side-glance at a near mark can
 * hide the entire pupil. Place a second, more distant acting mark along
 * the same bearing, with a gradual limit to side and vertical travel.
 * Use the same mark for both eyes and never move it with the camera. */
export function focusMark(v:Stage,target:V,limit=.238){
  if(!(limit>0&&limit<=.5))throw Error("Set a positive horizontal eye travel up to 0.5")
  const [x,y,z]=sightLine(v,target)
  const d=Math.max(.18,z-.219)
  const u=limit*Math.tanh(.95*x/(d*limit))
  const w=.226*Math.tanh(.92*(y+.011)/(d*.226))
  const reach=Math.max(4.8,Math.hypot(x,y,z))
  return [u*reach,w*reach-.011,reach+.219] as V
}
/** A sideways glance can have very little forward depth. Limit the
 * horizontal turn first, then restore the target elevation in the set.
 * A rolled skull contributes some height even to a horizontal eye turn. */
function actingMark(v:Stage,beat:Beat):V{
  const mark=focusMark(v,beat.focus,beat.eyeTravel)
  if(!beat.levelGaze)return mark
  const [x,y,z]=sightLine(v,beat.focus)
  const target=apply(v.head,[x,y+.011,z-.219])
  const slope=target[1]/Math.max(.18,Math.hypot(target[0],target[2]))
  const reach=mark[2]-.219
  const u=mark[0]/reach
  const level=slope*Math.hypot(1,u)-v.head.z[1]-u*v.head.x[1]
  const w=clamp(level/Math.max(.25,v.head.y[1]),-.226,.226)
  return [mark[0],w*reach-.011,mark[2]]
}

function bite(beat:Beat,smile:number){
  const shape=beat.speech?.shape
  if(shape==='teeth'||shape==='open')return 'open'
  if(shape==='round'||shape==='seal'||smile<.166)return 'covered'
  return undefined
}

export function reaction(v:Stage,beat:Beat){
  const model=character(v,{},true)
  const head=model.plan.items[0]
  if(head?.type!=='head')throw Error('Use a constructed head')
  const lookAt=actingMark(v,beat)
  const acting=facialPose(beat)
  const teeth=bite(beat,acting.smile)
  const speaking=beat.speech&&beat.speech.shape!=='rest'
  if(head.planes&&teeth)head.planes={...head.planes,bite:teeth,...(speaking?{lipTravel:.012}:{})}
  Object.assign(head,acting,{lookAt})
  // The little pendant has its own hinge. Keep the stud on the lobe.
  if(beat.drop&&v.job.actor==='oru'){
    const a=beat.drop*Math.PI/180
    const displaced=([x,y,z]:V):V=>[x-y*Math.sin(a)*.78,y*Math.cos(a),z+y*Math.sin(a)*.626]
    for(const piece of model.plan.items){
      if(piece.type==='stroke'&&piece.id.endsWith('-pendant'))piece.points=piece.points.map(displaced)
      if(piece.type==='solid'&&piece.at&&piece.id.endsWith('-drop')){
        piece.at=displaced(piece.at)
        piece.rotate=[piece.rotate?.[0]??0,0,beat.drop]
      }
    }
  }
  if(beat.drop&&v.job.actor==='sena'){
    const amount=clamp(beat.drop,-captain.motion.earSwing,captain.motion.earSwing)
    const a=amount*Math.PI/180
    for(const piece of model.plan.items){
      if(!((piece.type==='lathe'&&piece.id.endsWith('-drop'))||(piece.type==='solid'&&/-(crystal|hanger)$/.test(piece.id)))||!piece.at)continue
      const [x,y,z]=piece.at,d=.013+y
      piece.at=[x-d*Math.sin(a)*.72,d*Math.cos(a)-.013,z+d*Math.sin(a)*.694]
      piece.rotate=[piece.rotate?.[0]??0,piece.rotate?.[1]??0,(piece.rotate?.[2]??0)+amount]
    }
  }
  // Local geometry depends on the mark and the facial blend, never on
  // the viewing angle. Keep cached meshes isolated from other drawings.
  model.key=JSON.stringify([model.key,acting,lookAt,beat.drop??0,teeth,speaking])
  return model
}
export function inspectEyes(v:Stage,beat:Beat){
  const role=reaction(v,beat)
  const style=faceStyle.strip().parse(role.plan.items[0])
  const globes=headSurface(style).globes!
  const mark=actingMark(v,beat)
  return ([-1,1] as const).map(sign=>{
    const origin=role.seat.point(globes.origin(sign))
    const {direction,error}=globes.aim(sign,mark)
    const ray=apply(v.head,direction)
    return {origin,ray,error,ahead:dot(norm(sub(beat.focus,origin)),v.head.z),contact:add(origin,ray,globes.R*role.seat.height)}
  })
}
