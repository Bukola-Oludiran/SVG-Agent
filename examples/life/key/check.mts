/** Geometry verification and camera coordinates for the contact overlay.
 * One and a half are individual exposures. Use signed distances on
 * actual triangles and check the two ends of a shared wrist. */
import {writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {frames,rate,sceneAt,response,events,type Scene} from './score.mts'
import {framing,lens} from './scene.mts'
import {inspectTransfer} from '../../../src/construction/handoff/inspect.ts'
import {type V,dist,length} from '../../../src/construction/space.ts'
import {clash,collider} from '../../../src/construction/handoff/collisions.ts'
import {clockKey} from '../../../src/construction/handoff/key.ts'
import {articulate} from '../../../src/construction/handoff/hand.ts'
import {held} from '../../../src/construction/handoff/grip.ts'
import {add} from '../../../src/construction/space.ts'

const folder=process.argv[2]
if(!folder)throw Error('Use check.mts <new folder>')
mkdirSync(folder)
const maxima={gap:0,drift:0,reach:0,fingerLength:0,lateral:0,wrist:0,step:0,force:0,moment:0}
const rows=[],report=[]
const site=new Map<string,number>(),f=(x:number)=>+x.toFixed(3)
let previous:Scene|undefined
const base=inspectTransfer(sceneAt(1))
for(let i=0;i<frames*2-1;i++){
  const t=1+i/2,q=sceneAt(t),a=inspectTransfer(q)
  if(!a.ok)throw Error('Check exposure '+t+' '+JSON.stringify(a))
  maxima.force=Math.max(maxima.force,a.force)
  maxima.moment=Math.max(maxima.moment,a.moment)
  maxima.gap=Math.max(maxima.gap,a.maxGap)
  maxima.drift=Math.max(maxima.drift,a.maxSlip)
  maxima.reach=Math.max(maxima.reach,a.maxReach)
  const contacts=[...a.oru.contacts,...a.ama.contacts]
  for(const actor of ['oru','ama'] as const){
    const r=a[actor]
    maxima.fingerLength=Math.max(maxima.fingerLength,...r.bones.map((x,j)=>Math.abs(x-base[actor].bones[j]!)))
    maxima.lateral=Math.max(maxima.lateral,Math.abs(r.across))
    maxima.wrist=Math.max(maxima.wrist,r.wristAngle)
    if(previous)maxima.step=Math.max(maxima.step,dist(previous[actor].seat.wrist,q[actor].seat.wrist))
    for(const c of r.contacts){
      const id=actor+'-'+c.part
      if(!site.has(id))site.set(id,t)
    }
  }
  function project(shot:'wide'|'hands'){
    const {view,px,py,scale}=framing(q,{shot})
    const point=(v:V)=>{
      const [x,y]=view.pt(v)
      return [f(x*scale+px),f(y*scale+py)]
    }
    return {mass:point(a.center),sites:contacts.map(c=>point(c.world)),
      wrists:[point(a.oru.wrist),point(a.ama.wrist)]}
  }
  const {drop,angle}=response(t)
  const weight=q.cue.share
  if(t<events.clasp&&weight!==0||t>=events.take&&weight!==1)throw Error('Invalid support '+t)
  const summary={t,lens:lens(t,'film'),weight,drop,angle,
    fingers:contacts.map(c=>c.grip+'-'+c.part),wide:project('wide'),hands:project('hands'),
    torque:[length(a.oru.wristTorque),length(a.ama.wristTorque)].map(f),
    pressure:contacts.map(c=>f(c.pressure))}
  rows.push(summary)
  const info={t,weight,sites:contacts.length,oruwrist:a.oru.wrist,amawrist:a.ama.wrist,
    orubend:a.oru.across,amabend:a.ama.across,drop,angle,maxGap:a.maxGap,maxDrift:a.maxSlip,reach:a.maxReach,
    hits:a.hits.length}
  report.push(info)
  previous=q
}
if(site.size!==8||maxima.wrist>30||maxima.lateral>15||maxima.step>.04||maxima.fingerLength>1e-8)
  throw Error('Unexpected motion '+JSON.stringify(maxima))
const key=clockKey().surfaces.map(collider)
const early=held('ama')
early.wrist=add(early.wrist,[.8,-1,0],.055)
const negative=clash(articulate('ama',early).drawing.surfaces,key)
if(!negative.length)throw Error('Missed a closed hand passing through the stem.')
const result={frames,rate,seconds:frames/rate,halfFrameSamples:rows.length,contacts:Object.fromEntries(site),
  units:{length:'head heights',wrist:'degrees',step:'head heights per half frame',weight:'fraction of one key'},
  maxima,intersections:0,negativeControl:negative,scope:'Hands against the key, neighboring digits, the hands against each other and the cuffs against the key. Load is an animation cue.'}
writeFileSync(join(folder,'Timeline.json'),JSON.stringify(rows)+'\n',{flag:'wx'})
writeFileSync(join(folder,'Checks.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'})
const header=Object.keys(report[0]!).join(',')
writeFileSync(join(folder,'Checks.csv'),[header,...report.map(r=>Object.values(r).map(x=>Array.isArray(x)?'"'+x.join(' ')+'"':x).join(','))].join('\n')+'\n',{flag:'wx'})
console.log(result)
