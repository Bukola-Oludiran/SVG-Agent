/** Move the visible parts of an expression together. Everything is
 * evaluated before the head turns. Keep the original face, gaze and
 * dental construction. This is also used for a head on a figure. */
import {z} from 'zod'
import type {ConstructionPlan} from './index'
import {expressions,type Expression} from './expression'
import {clamp,lerp} from './space'
import type {FaceStyle,ActingStyle} from './head'
import {actingPolicy} from './acting-policy'

export const emotions=['anger','protest','worry','question','smile','alarm','hush','wry'] as const
export type Emotion=typeof emotions[number]
export const actingSpec=z.object({
  emotion:z.enum(emotions), strength:z.number().finite().min(0).max(1).default(1),
  lead:z.enum(['right','left']).default('right'),
}).strict()
export type Acting=z.input<typeof actingSpec>
export const gain={still:0,reserved:.66,read:1,stage:1.32}
type Gain=keyof typeof gain
export type ActingRule=Record<'brows'|'eyelids'|'lip'|'part',Gain>
export const withoutActing:ActingRule={brows:'still',eyelids:'still',lip:'still',part:'still'}
type Brow=[number,number,number] // inner end, arch, tail
type Lid=[number,number] // upper lid and cheek
type Score={first:Expression;arch:Brow;other?:Brow;eye:Lid;far?:Lid;
  lip:[number,number,number,number,number]} // lift, slant, stretch, opening, purse
// A drawing vocabulary, independent of the measurements in the benchmark.
// "right" is the actor's right, on our left in a frontal view.
const cues:Record<Emotion,Score>={
  anger:{first:'resolve',arch:[-.58,-.03,-.12],eye:[-.79,.29],lip:[-.28,.08,-.03,0,.02]},
  protest:{first:'wonder',arch:[.19,.46,.23],eye:[.33,.08],lip:[-.22,.09,-.18,.426,.11]},
  worry:{first:'doubt',arch:[.67,-.06,-.26],eye:[.247,-.04],lip:[-.48,-.15,-.15,.178,.05]},
  question:{first:'doubt',arch:[.21,.618,.22],other:[-.13,-.05,-.27],eye:[.18,.08],far:[-.49,.32],lip:[.25,-.55,.18,.028,.01]},
  smile:{first:'delight',arch:[-.03,.081,.04],eye:[-.09,.627],lip:[.922,.12,.88,.154,0]},
  alarm:{first:'wonder',arch:[.89,.83,.53],eye:[.916,-.57],lip:[-.38,0,-.167,1,.256]},
  hush:{first:'wonder',arch:[.44,.74,.38],eye:[.46,-.38],lip:[.154,.04,-.392,.187,.43]},
  wry:{first:'doubt',arch:[.07,.47,.08],other:[-.27,.04,-.264],eye:[-.48,.306],far:[-.62,.526],lip:[.485,.862,.074,.034,.052]},
}
export const priorEmotion=(e:Emotion)=>expressions[cues[e].first]
type Performance=Pick<FaceStyle,'smile'|'mouthTilt'|'mouth'|'purse'|'lids'|'blink'|'brow'|'browTilt'|'acting'>

export function faceBeat(spec:Acting,rule:ActingRule=actingPolicy):Performance{
  const {emotion,strength:u,lead}=actingSpec.parse(spec)
  const cue=cues[emotion],old=expressions[cue.first]
  const side=lead==='right'?1:-1
  const g=gain[rule.brows],e=gain[rule.eyelids],m=gain[rule.lip],d=gain[rule.part]
  const [lift,tilt,stretch,gap,purse]=cue.lip
  const signed=(a:number)=>clamp(a,-1,1)
  // The prior preset already has travel. Interpolate out of it through
  // neutral. Increased force must never invert a lid or open a closed seam.
  const shape=(arch:Brow,lid:Lid):ActingStyle['right']=>({
    inner:signed(arch[0]*g*u),arch:signed(arch[1]*g*u),tail:signed(arch[2]*g*u),
    upper:signed(lid[0]*e*u),cheek:signed(lid[1]*e*u),
  })
  const a=shape(cue.arch,cue.eye),b=shape(cue.other??cue.arch,cue.far??cue.eye)
  const lids:FaceStyle['lids']={...old.lids}
  const blink=clamp(old.blink*(1-e))*u
  const out:Performance={
    smile:signed(lerp(old.smile,lift,m))*u,
    mouthTilt:signed(lerp(old.mouthTilt,tilt,m))*side*u,
    mouth:clamp(lerp(old.mouth,gap,Math.min(d,1.12))+(d>1?.09*gap:0))*u,
    purse:clamp(lerp(old.purse,purse,d))*u,
    brow:old.brow*u*(1-Math.min(g,1)),browTilt:side*old.browTilt*u*(1-Math.min(g,1)),
    blink,lids:Object.fromEntries(Object.entries(lids).map(([k,v])=>[side>0?k:k==='left'?'right':'left',clamp(v*(1-e))*u])),
  }
  if(g||e||m)out.acting={left:side>0?b:a,right:side>0?a:b,stretch:signed(stretch*m)*u}
  return out
}
export function performFace(input:ConstructionPlan,spec:Acting,id?:string):ConstructionPlan{
  const found=input.items.filter(q=>(q.type==='head'||q.type==='figure')&&(!id||q.id===id))
  if(found.length!==1)throw Error('Choose one head or figure by id for acting.')
  const item=found[0]!,fields=faceBeat(spec)
  const items=input.items.map(q=>{
    if(q!==item)return q
    if(q.type==='head'){
      if(!q.planes)throw Error('Acting needs a head with planes. Use expression for a legacy head.')
      return {...q,...fields}
    }
    if(q.type!=='figure'||!q.face?.planes||q.finish==='masses')throw Error('Acting needs visible face planes on the figure.')
    return {...q,face:{...q.face,...fields}}
  })
  return {...input,items}
}
