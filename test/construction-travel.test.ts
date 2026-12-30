import {describe,it,expect} from 'vitest'
import {type V,add,dist} from '../src/construction/space'
import {bend,placement,tracking} from '../src/construction/travel/course'
import {stride,type Strike} from '../src/construction/travel/stride'
import {act,framing,viewOf} from '../examples/life/passage/score.mts'
import {alternate,cuts,frames,lens,takeSpec,worldTime} from '../examples/life/passage/timeline.mts'
import {exposure,oruRun,amaRun} from '../examples/life/passage/route.mts'
import {water} from '../examples/life/passage/flight.mts'
import {ground,district} from '../examples/life/passage/canal.mts'
import {inspect,landmarks} from '../examples/life/passage/inspect.mts'
import {recipe,still} from '../examples/life/passage/recipe.mts'
import {revision,range} from '../examples/life/passage/revision.mts'
import {act as clock} from '../examples/life/answer/score.mts'
import {paths} from '../examples/life/passage/traces.mts'

describe('Running on the canal',()=>{
  it('round-trips positions in straight and curved lanes',()=>{
    const v:V=[.918,-1.18,3.204]
    for(const radius of [Infinity,18,-31.7]){
      const lane=bend(radius,-19)
      for(const s of [-57,0,23]){
        const a=lane(s,1.4,.7)
        expect(dist(a.local(a.world(v)),v)).toBeLessThan(1e-9)
        expect(dist(a.p,lane(s,1.4,1.7).p)).toBeCloseTo(1,10)
        expect(dist(a.p,lane(s,0,.7).p)).toBeCloseTo(1.4,10)
      }
    }
    expect(()=>bend(0)).toThrow()
    expect(()=>placement(v,Infinity)).toThrow()
  })
  it('rejects impossible cameras or non-finite controls',()=>{
    expect(()=>tracking([0,0,0],20,89,3,5)).toThrow()
    expect(()=>tracking([0,0,0],NaN,0,3,5)).toThrow()
    const camera=tracking([0,0,0],30,4,8,10)
    expect(()=>camera.plate(placement(add(camera.at,camera.eye,1),0),[0,0,0])).toThrow()
    expect(()=>takeSpec.parse({orbit:15})).toThrow()
    expect(()=>takeSpec.parse({bank:'flip'})).toThrow()
    expect(()=>takeSpec.parse({height:10})).toThrow()
    expect(()=>takeSpec.parse({energy:.48})).toThrow()
    expect(()=>takeSpec.parse({hold:2})).toThrow()
    expect(()=>recipe.parse({...still(409),include:['Oru','Oru']})).toThrow()
    expect(()=>still(751)).toThrow()
  })
  it('requires alternating steps and approach and exit prints',()=>{
    const p:Strike[]=Array.from({length:9},(_,i)=>({side:i%2?'left':'right',s:i*3.2,t:8*i,h:0,lane:.55}))
    const run=stride(bend(),p)
    expect(run.at(12).last.side).toBe('left')
    expect(()=>run.at(3)).toThrow()
    expect(()=>run.at(60)).toThrow()
    expect(()=>run.at(NaN)).toThrow()
    expect(()=>stride(bend(),p,{compression:NaN})).toThrow()
    for(const change of [{side:'right' as const},{s:0},{t:3},{leap:-1}]){
      const invalid=p.map((q,i)=>i===3?{...q,...change}:q)
      expect(()=>stride(bend(),invalid)).toThrow()
    }
  })
  it('keeps the boot in place when the camera rolls and preserves the portrait',()=>{
    let n=0,worst=0
    for(let t=71;t<=frames;t++){
      const {camera,id,w}=framing(t)
      for(const run of [oruRun,amaRun]){
        const m=run.at(w),plate=viewOf(m,camera,id)
        const p=m.feet[m.last.side].contact
        if(!p)continue
        n++
        const [x,y]=camera.screen(m.place.world(p)),[u,v]=plate.project(p)
        worst=Math.max(worst,Math.hypot(u-x,v-y))
        const brow:V=[.3,6.71,.51]
        expect(plate.fit(brow)).toBe(brow)
      }
    }
    expect(n).toBeGreaterThan(850)
    expect(worst).toBeLessThan(1e-7)
  })
  it('has no discontinuity at a toe release or a heel plant',()=>{
    for(const run of [oruRun,amaRun]){
      let error=0
      for(const q of run.steps.filter(q=>q.t>73&&q.t<715)){
        for(const u of [q.t,q.release]){
          const a=run.at(u-.00001),b=run.at(u+.00001)
          const x=a.place.world(a.feet[q.side].ankle)
          const y=b.place.world(b.feet[q.side].ankle)
          error=Math.max(error,dist(x,y))
        }
      }
      expect(error).toBeLessThan(.001)
    }
  })
})

describe('Where the River Climbs',()=>{
  it('starts with the preceding pose and detaches the two claws together',()=>{
    const prior=clock(600),first=act(1)
    if(first.kind!=='glove')throw Error('Missing opening pose')
    expect(first.s.o.job.pose).toEqual(prior.o.job.pose)
    expect(first.s.a.job.pose).toEqual(prior.a.job.pose)
    expect(first.s.q.beak).toEqual(prior.q.beak)
    expect(inspect(act(26)).soles.every(s=>s.slip<1e-8&&s.gap<1e-8)).toBe(true)
    expect(inspect(act(27)).soles.every(s=>s.gap>.01)).toBe(true)
  })
  it('runs one clock through the leap, the tap and the second landing',()=>{
    expect(cuts.map(c=>c.start)).toEqual([1,71,151,209,287,357,446,505,585,668])
    expect(lens(356.9).id).toBe('look')
    expect(lens(357).id).toBe('leap')
    for(let t=1;t<=frames;t++){
      expect(worldTime(t)).toBeGreaterThan(worldTime(t-1))
      expect(exposure(worldTime(t))).toBeCloseTo(t,5)
    }
    for(const t of [220,221,222]){
      const a=act(t)
      if(a.kind!=='race')throw Error('Missing flight')
      expect(a.bird.point.world(a.bird.q.beak)[1]<=water).toBe(t===221)
    }
    for(const [t,left,right] of [[372,true,true],[401,false,true],[409,false,false],
      [419,true,false],[433,true,true]] as const){
      const q=inspect(act(t))
      expect(q.problems).toEqual([])
      expect(q.oru.loads.length>0).toBe(left)
      expect(q.ama.loads.length>0).toBe(right)
      expect(q.key).toHaveLength(3)
    }
  })
  it('keeps the set fixed under a new lens and covers the entire painted field',()=>{
    const a=act(409),b=act(409,{edit:{orbit:-13,height:7}})
    if(a.kind!=='race'||b.kind!=='race')throw Error('Expected race')
    expect(landmarks(a)).toEqual(landmarks(b))
    expect(b.o.plate.project(b.o.actor.v.get('head'))).not.toEqual(a.o.plate.project(a.o.actor.v.get('head')))
    expect(district(a.frame).startsWith(ground)).toBe(true)
    const focus=paths({},418,419)
    expect(focus[0]!.marks.filter(m=>m.solid)).toHaveLength(0)
    expect(focus[1]!.marks.filter(m=>m.solid)).toHaveLength(1)
  })
  it('selects the complete edit window including the approach and recovery',()=>{
    expect(range).toEqual({bank:[341,456],camera:[357,445],energy:[341,460]})
    const take=revision({},alternate)
    expect(take.rows).toBe(120)
    expect(revision({},{}).rows).toBe(0)
    expect(revision({},{orbit:2}).rows).toBe(89)
    expect(take.spans.flatMap(s=>Array.from({length:s.last-s.first+1},(_,i)=>s.first+i)))
      .toEqual(Array.from({length:750},(_,i)=>i+1))
  })
})
