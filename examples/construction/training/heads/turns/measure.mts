/** Project a single face with independent mouth settings. No camera edits
 * and no free 2D translations. Hold the eyes, skull and nose fixed. */
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {faceStyle,headSurface} from '../../../../../src/construction/head'
import {orbitModel} from '../../../../../src/construction/orbital'
import {oralModel} from '../../../../../src/construction/oral'
import {type MouthRule,type MouthCue,mouthControls,seedMouth,cueOptions,mouthCues} from '../../../../../src/construction/mouth-cue'
import {camera,sample,type V,type P} from '../../../../../src/construction/space'
const [mode,out]=process.argv.slice(2) as [string,string]
if(!['train','test'].includes(mode)||!out)throw Error('Give train|test and a folder.')
mkdirSync(out,{recursive:true})
const dir=fileURLToPath(new URL('.',import.meta.url))
const file=(key:string)=>join(out,key+'.json')
const save=(key:string,d:unknown)=>writeFileSync(file(key),JSON.stringify(d)+'\n',{flag:'wx'})
const keys=<T extends object>(q:T)=>Object.keys(q) as (keyof T)[]
const rules:MouthRule[]=[]
for(const span of keys(cueOptions.span))for(const opening of keys(cueOptions.opening))for(const height of keys(cueOptions.height))
 for(const projection of keys(cueOptions.projection))for(const corners of keys(cueOptions.corners))
    rules.push({span,opening,height,projection,corners})
assert.equal(rules.length,1200)
const language={
 span:{common:'Keep the same base span for all cues.',compact:'Use four fifths of the full span.',acting:'Narrow focused lips and let laughter widen the seam.',wide:'Allow a broad call for surprise.',tense:'Stretch a laugh, pinch focus and worry.'},
 opening:{simple:'Open the mouth most for the laugh.',murmur:'Use a smaller opening throughout.',spoken:'Part the lips for speech.',sing:'Open broadly for a laugh or startled cry.',contrast:'Close quiet lips and drop the jaw for a laugh or surprise.'},
 height:{neutral:'Keep the seam near the upper third.',high:'Raise the seam 1.6% of head height.',low:'Drop the seam 1.6% of head height.',middle:'Lower the seam 0.8% of head height.'},
 projection:{neutral:'Keep the base tooth depth.',back:'Set the arch back 1.5% of head height.',light:'Draw the arch back 0.75% of head height.',forward:'Bring the tooth arch forward 1.1% of head height.'},
 corners:{calm:'Ease the corner lift.',neutral:'Keep the standard corner lift.',drawn:'Pull the corners a little farther.'},
}
assert.equal(existsSync(file('freeze')),mode==='test')
if(mode==='train')save('rules',{kind:'oral',seed:seedMouth,weights:cueOptions,language})
const policy:MouthRule=mode==='test'?JSON.parse(readFileSync(file('freeze'),'utf8')).policy:seedMouth
const key=(r:MouthRule)=>keys(seedMouth).map(k=>r[k]).join('/')
const box=(pts:P[])=>{
 const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1])
 const a=Math.min(...xs),b=Math.max(...xs),c=Math.min(...ys),d=Math.max(...ys)
 return [(a+b)*.5,(c+d)*.5,b-a,d-c] as const
}
const fixed={expressive:.96,eye:.953,nose:.93,jaw:1,roundness:.54}
const lenses=new Map<string,ReturnType<typeof camera>>()
const memo=new Map<string,number[]>()
function prediction(turn:number,pitch:number,cue:MouthCue,r:MouthRule,details=false){
 const id=[turn,pitch,cue,key(r),details].join('/')
 if(memo.has(id))return memo.get(id)!
 const uid=turn+'/'+pitch
 if(!lenses.has(uid))lenses.set(uid,camera({projection:'orthographic',span:2,elevation:pitch*10,azimuth:-17*turn}))
 const project=lenses.get(uid)!.plot
 const knobs=mouthControls(cue,r)
 const face=faceStyle.parse({...fixed,...knobs,planes:{eyeLevel:-.014,...knobs.planes}})
 const head=headSurface(face)
 const f=head.planes!
 const eyes=[-1,1].map(sign=>{
   const o=orbitModel(face,head.globes!,sign)
   return [true,false].flatMap(top=>sample(26,t=>project(o.rim(t,top))))
 })
 const [a,b]=box(eyes[0]!),[c,d]=box(eyes[1]!)
 const dx=c-a,dy=d-b,len=dx*dx+dy*dy
 const roll=([x,y]:P):P=>{
   const h=x-(a+c)*.5,k=y-(b+d)*.5
   return [(h*dx+k*dy)/len,(h*dy-k*dx)/len]
 }
 const flat=(q:V)=>roll(project(q))
 const m=oralModel(f,face)
 const lips=[-1,1].flatMap(sign=>sample(40,t=>flat(m.inside(t,sign))))
 const mouth=box(lips)
 const data=details?[...eyes.flatMap(q=>box(q.map(roll)).slice(2)),...flat(f.point(0,f.tip)),...mouth,...flat(f.point(0,f.floor))]:[...mouth]
 if(details){
    // Diagnostic only. Cross the skin at the requested page heights.
    const sense=Math.sign(turn)||1
    const sections=[0,.45,.85].map(h=>{
      const x=sample(108,t=>{
         let lo=f.floor,hi=.25
         for(let i=0;i<16;i++){
            const y=(lo+hi)*.5
            if(flat(f.cranium(t,y))[1]>h)lo=y
            else hi=y
         }
         return sense*flat(f.cranium(t,lo))[0]
      })
      return [Math.max(...x),Math.min(...x)] as const
    })
    data.push(...sections.map(q=>q[0]),sections[2]![1])
 }
 assert(data.every(Number.isFinite))
 memo.set(id,data)
 return data
}
for(const split of mode==='train'?['train','validation']:['test','extra']){
 const rows=readFileSync(join(dir,split+'.tsv'),'utf8').split('\n').filter(l=>l&&!l.startsWith('#')).map(l=>{
   const [id,signed,p,act,...pts]=l.split('\t')
   const turn=Number(signed),pitch=Number(p),cue=act as MouthCue
   const target=pts.map(v=>v==='-'?null:Number(v))
   assert(mouthCues.includes(cue)&&Math.abs(turn)<=2&&Math.abs(pitch)<=1&&target.length===16&&target.slice(6,10).every(Number.isFinite))
   const choices=mode==='train'?rules:[seedMouth,policy]
   const options=Object.fromEntries(choices.map(r=>{
     const estimate=prediction(turn,pitch,cue,r)
     const error=estimate.reduce((s,x,i)=>s+Math.abs(x-target[i+6]!),0)/4
     return [key(r),{error,soft:1-error,hard:error<=.10}]
   }))
   return {id,turn,pitch,cue,target,options,original:prediction(turn,pitch,cue,seedMouth,true),
      selected:mode==='test'?prediction(turn,pitch,cue,policy,true):undefined}
 })
 console.log(split,rows.length,memo.size,'projections')
 save(split,rows)
}
