/** Scan the performance without rasterising it. Each pass calls the
 * pose solver from rest. --deep also intersects the printed triangles. */
import {writeFileSync} from 'node:fs'
import {type V,dist,sub,length} from '../../../src/construction/space.ts'
import {channel,keyProfile} from '../../../src/construction/winding/spring.ts'
import {act,cues,steps,springs,rate,frames,type Acting} from './score.mts'
import {automaton} from './bird.mts'
import {follower} from './arbor.mts'
import {inspect} from './rig.mts'
const args=process.argv.slice(2),value=(k:string)=>args.includes(k)?args[args.indexOf(k)+1]:undefined
const deep=args.includes('--deep'),step=1/Number(value('--samples')??1)
const path=value('--out')
const resistance=Number(value('--resistance')??1)
if(![1,.5,.25].includes(step))throw Error('Use 1, 2 or 4 samples per frame.')
const peaks:Record<string,{amount:number,frame:number}>={}
const failures:{t:number,issues:string[],hits?:unknown}[]=[]
let previous:Acting|undefined,first:number[]|undefined,minimum=Infinity,count=0,turns=0,contacts=0
const phase=(t:number)=>t<cues.take?'pickup':t<cues.offSeat?'prep':t<steps.left.lift?'rise':
  t<cues.ready?'steps':t<cues.brace?'reach':t<cues.engage?'insert':t<cues.unseat?'turn':'return'
const flight={left:0,right:0}
for(let t=1;t<=frames;t+=step){
  const q=act(t,{},{resistance}),m=inspect(q,deep),{drive,grip}=q
  count++
  const issues=[...m.errors]
  const peak=(key:string,amount:number)=>{
    if(!Number.isFinite(amount))issues.push(key)
    if(!peaks[key]||peaks[key]!.amount<amount)peaks[key]={amount,frame:t}
  }
  const v=(a:V,b:V)=>length(sub(a,b))
  peak('supportError',Math.abs(q.support.total-1))
  peak('wristMomentError',m.moment)
  peak('keyForceError',m.force)
  peak('reachError',m.maxReach)
  peak('padGap',m.maxGap)
  peak('padSlip',m.maxSlip)
  peak('insertionError',m.depthError)
  peak('resistance',drive.resistance)
  if(t>=cues.insert&&t<=cues.remove){
    peak('axisError',m.fit.axisError)
    peak('radialError',m.fit.off)
    peak('rotationError',m.fit.rollError)
    minimum=Math.min(minimum,m.fit.clearance)
    if(m.fit.clearance<=0)issues.push('insufficient channel')
  }
  const bones=[...m.left.digits,...m.right.digits]
  first??=bones
  peak('fingerLengthError',Math.max(...first.map((b,i)=>Math.abs(bones[i]!-b))))
  for(const side of ['left','right'] as const){
    const s=q.stance.feet[side],old=previous?.stance.feet[side]
    const info=m[side]
    contacts+=info.contacts.length
    peak(side+'WristAngle',info.wrist)
    if(s.ground==='air')flight[side]++
    if(old){
      for(const p of ['heel','toe'] as const)if(s[p][1]<1e-9&&old[p][1]<1e-9)peak('floorSlide',v(s[p],old[p]))
    }
    if(previous){
      peak('elbowTravel',v(q[side].chain.b,previous[side].chain.b)/step)
      peak('kneeTravel',v(q.v.limb(side,'Leg').b,previous.v.limb(side,'Leg').b)/step)
    }
  }
  if(t>=cues.touch&&m.right.contacts.length!==3)issues.push('pinch')
  if(t>=cues.brace&&m.left.contacts.length!==5)issues.push('brace')
  if(t>=cues.offSeat&&q.support.sit!==0)issues.push('seat release')
  if(t>=cues.touch&&previous&&t>cues.touch){
    for(const side of ['left','right'] as const){
      if(side==='left'&&t<=cues.brace)continue
      peak(side+'WristTravel',dist(grip[side].wrist,previous.grip[side].wrist)/step)
    }
  }
  if(previous){
    if(drive.drum<previous.drive.drum-1.e-9)issues.push('spring runs backwards')
    if(drive.teeth>previous.drive.teeth)turns+=drive.teeth-previous.drive.teeth
  }
  if(t>=cues.unlock&&drive.drum!==270)issues.push('incomplete turn')
  if(t>=cues.remove&&drive.depth!==0)issues.push('key still inserted')
  const bird=automaton(t)
  for(let i=1;i<bird.links.length;i++)for(const j of [0,1]){
    const d=v(bird.links[i]![j]!,bird.links[i-1]![j]!)
    peak('birdLinkError',Math.abs(d-bird.length))
  }
  if(issues.length){
    failures.push({t,issues,hits:m.hits.slice(0,3)})
    if(failures.length<=12)console.error(t,phase(t),issues,m.hits[0]?.owner,m.hits[0]?.object)
  }
  previous=q
  if(deep&&t%60===0)console.error('Checked',t,'/',frames,'exposures',failures.length,'flagged')
}
const [a,b]=follower(0),[x,y]=follower(1)
if(a!==x||y!==b||turns!==18||springs.clicks.length!==turns||minimum<=0)throw Error('Inspect ratchet, tooth count and channel')
for(const [i,t] of springs.clicks.entries())if(Math.abs(springs.state(t).drum-15*(i+1))>1e-6)throw Error('Pawl timing at tooth '+(i+1))
for(const key of ['floorSlide','leftWristTravel','fingerLengthError','birdLinkError','radialError','axisError','rotationError']){
  const p=peaks[key]!
  if(p.amount>1e-6)failures.push({t:p.frame,issues:[key]})
}
const result={ok:!failures.length,frames,rate,count,step,deep,resistance,flight,contacts,turns,clicks:springs.clicks,
  channel,profile:keyProfile(),minimum,peaks,failures,
  units:'Distances are in head heights. Angles are degrees. Body support and torque are posing cues.',
  scope:'Reach, support, boot pivots, shelf and key contacts, button and finger slip, barrel clearance, one-way wind, automaton links. The deep pass also tests hand, nail, cuff and key surface pairs and samples vertices against the shelf and cylinder. It does not certify all cloth or hair intersections.'}
if(path)writeFileSync(path,JSON.stringify(result,null,2)+'\n',{flag:'wx'})
console.log(JSON.stringify({ok:result.ok,count,contacts,turns,minimum,failures:failures.length}))
if(failures.length)process.exitCode=1
