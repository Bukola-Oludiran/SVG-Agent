import {describe,it,expect} from 'vitest'
import {add,dist,Y,turn,O} from '../src/construction/space'
import {makeSpring,camLift,dockKey,fitSocket,keyProfile,exposedKey,
  footAt,windSupport,workingHands,inspectWinding} from '../src/construction'
import {bearing} from '../src/construction/winding/balance'
import {keyTip,trailingStuds} from '../src/construction/handoff/key'
import {act,steps,springs,socket,cues,rate,frames} from '../examples/life/wind/score.mts'
import {station} from '../examples/life/wind/rig.mts'
import {recipe,still,poseFrom,settings} from '../examples/life/wind/recipe.mts'
import {automaton} from '../examples/life/wind/bird.mts'
import {cuts,framing} from '../examples/life/wind/scene.mts'

describe('The First Tick',()=>{
  it('passes both raised teeth through the slot and cuts at the face',()=>{
    const profile=keyProfile()
    expect(profile.required).toBeLessThan(springs.c.depth)
    expect(profile.gap).toBeGreaterThan(.0029)
    for(const depth of [0,.008,.018,.069,.173,.21,.278]){
      const key=exposedKey(depth)
      const points=key.surfaces.flatMap(s=>s.rows.flat())
      expect(Math.max(...points.map(p=>p[0]))).toBeCloseTo(keyTip-depth,8)
      if(depth===.278)expect(key.surfaces.some(s=>s.name.includes('bit'))).toBe(false)
    }
    const p=dockKey(socket,.278,67)
    expect(fitSocket(p,socket,67).clearance).toBeGreaterThan(.0029)
    expect(fitSocket({...p,center:add(p.center,Y,.013)},socket,67).clearance).toBeLessThan(0)
    expect(fitSocket(p,socket,34).clearance).toBeLessThan(0)
    expect(fitSocket(dockKey(socket,.154,0),socket,0).cleared).toBe(false)
    expect(()=>makeSpring({...springs.c,depth:.121})).toThrow(/clearance/)
    expect(()=>makeSpring({...springs.c,pitch:13})).toThrow(/tooth/)
    expect(()=>makeSpring({...springs.c,withdraw:285})).toThrow()
  })
  it('advances eighteen teeth and retains energy on all three returns',()=>{
    expect(springs.clicks).toHaveLength(18)
    let value=0
    for(let t=190;t<410;t+=.125){
      const q=springs.state(t)
      expect(q.drum).toBeGreaterThanOrEqual(value)
      if(q.bearing<1){expect(q.angle).toBe(0);expect(q.resistance).toBe(0)}
      if(q.angle>0)expect(q.depth).toBe(springs.c.depth)
      value=q.drum
    }
    for(const [i,s] of springs.c.strokes.entries()){
      expect(springs.state(s.stop).angle).toBe(90)
      expect(springs.state(s.back).angle).toBe(0)
      expect(springs.state(s.back).drum).toBe((i+1)*90)
      expect(springs.state(s.stop).drum).toBe(springs.state(s.back).drum)
    }
    for(const [i,t] of springs.clicks.entries())expect(springs.state(t).drum).toBeCloseTo(15*(i+1),7)
    expect(camLift(.936)).toBeGreaterThan(.79)
    expect(camLift(1)).toBe(0)
    expect(springs.state(540).teeth).toBe(18)
  })
  it('resets during a one-frame return and rejects invalid drive times',()=>{
    const shot=makeSpring({...springs.c,strokes:[{start:232,stop:260,back:261}],unlock:260,withdraw:261})
    expect(shot.state(260.5).angle).toBe(90)
    expect(shot.state(260.75).angle).toBeCloseTo(45)
    expect(shot.state(261)).toMatchObject({teeth:6,angle:0,resistance:0})
    expect(()=>shot.state(NaN)).toThrow(/finite/)
    expect(()=>makeSpring({...springs.c,rate:Infinity})).toThrow()
    expect(()=>makeSpring({...springs.c,pitch:Number.MIN_VALUE})).toThrow()
  })
  it('transfers spring pressure through the planted palm, shoulder, ribs and hips',()=>{
    const free=act(351,{},{resistance:0})
    const tight=act(351,{},{resistance:1.1})
    expect(tight.drive.angle).toEqual(free.drive.angle)
    expect(tight.drive.drum).toEqual(free.drive.drum)
    expect(tight.grip.center).toEqual(free.grip.center)
    expect(dist(tight.grip.left.wrist,free.grip.left.wrist)).toBeLessThan(1e-9)
    expect(tight.body.ribs[1]).toBeGreaterThan(free.body.ribs[1])
    expect(tight.body.root[1]).toBeLessThan(free.body.root[1])
    expect(free.job.strength).toBeDefined()
    expect(tight.job.strength).toBeGreaterThan(free.job.strength!)
    expect(tight.support.rest).toBeGreaterThan(free.support.rest)
    expect(dist(tight.right.chain.a,free.right.chain.a)).toBeGreaterThan(.005)
    for(const pose of [free,tight])expect(inspectWinding(pose,station,true).ok).toBe(true)
    expect(()=>act(351,{},{resistance:NaN})).toThrow()
  })
  it('separates timekeeping, withdrawal and the release linkage',()=>{
    expect(springs.state(cues.unlock-1).swing).toBe(0)
    expect(springs.state(cues.six-1).second).toBe(354)
    expect(springs.state(cues.six+7)).toMatchObject({hour:180,minute:360,second:360,six:1})
    const v=springs.state(cues.six+rate/2).swing
    expect(springs.state(cues.six+rate).swing).toBeCloseTo(-v)
    for(let t=382;t<=540;t+=.5){
      const q=automaton(t)
      for(let i=1;i<q.links.length;i++)for(const row of [0,1])
        expect(dist(q.links[i]![row]!,q.links[i-1]![row]!)).toBeCloseTo(q.length,8)
    }
  })
  it('keeps the toe still on departure and the heel still after landing',()=>{
    for(const s of Object.values(steps)){
      const start=footAt(s,s.lift),stop=footAt(s,s.settle)
      for(let t=s.lift;t<=s.settle;t+=.25){
        const p=footAt(s,t)
        expect(Math.min(p.toe[1],p.heel[1])).toBeGreaterThan(-1e-7)
        expect(dist(p.toe,p.heel)).toBeCloseTo(dist(start.toe,start.heel),9)
        if(t<=s.leave)expect(dist(start.toe,p.toe)).toBeLessThan(1e-9)
        else if(t>=s.land)expect(dist(stop.heel,p.heel)).toBeLessThan(1e-9)
        else expect(()=>bearing(p,.2,.5)).toThrow(/flight/)
      }
    }
    expect(act(42).support.sit).toBeGreaterThan(.5)
    expect(act(cues.offSeat).support.sit).toBe(0)
    expect(act(100).support.right.weight).toBe(1)
    expect(act(126).support.left.weight).toBe(1)
  })
  it('keeps the thumb, two bosses and the planted hand fixed while the wrist turns',()=>{
    const first=act(228),studs=trailingStuds()
    const fixed=first.grip.left.contacts.map(c=>first.grip.at(c.point))
    for(const t of [179,221.5,232,248,260,268.5,287,297,334,353,370,398,414,540]){
      const q=act(t),check=inspectWinding(q,station)
      expect(check.errors).toEqual([])
      expect(dist(q.grip.left.wrist,first.grip.left.wrist)).toBeLessThan(1e-8)
      for(const [i,c] of q.grip.left.contacts.entries())
        expect(dist(q.grip.at(c.point),fixed[i]!)).toBeLessThan(1e-8)
      for(const c of q.grip.right.contacts)
        expect(dist(c.point,studs[c.part as keyof typeof studs].center)).toBeLessThan(1e-8)
      expect(check.maxReach).toBeLessThan(1e-8)
      expect(check.moment).toBeLessThan(1e-8)
    }
    const bad={...first.prop,bearing:.999,resistance:.15,share:1,cradle:0,open:0}
    expect(()=>windSupport(bad)).toThrow(/Engage/)
    expect(()=>windSupport({...bad,resistance:0,open:.034})).toThrow(/Support/)
    expect(()=>windSupport({...bad,share:NaN})).toThrow()
    expect(()=>windSupport({...bad,share:1.05})).toThrow()
  },20000)
  it('distinguishes a flat thumb contact from penetration after a round trip through set space',()=>{
    const pose=act(333.5,{},{resistance:1.1})
    const check=()=>inspectWinding(pose,station,true)
    expect(check().errors).toEqual([])
    const digit=pose.grip.right.hand.digits.find(d=>d.id==='thumb')!
    const plane=trailingStuds().thumb.center[2]
    for(const row of digit.pad.rows)for(const p of row){
      if(p[2]===plane)p[2]+=.002
    }
    const altered=check()
    expect(altered.errors).toContain('surface crossing')
    expect(altered.hits.some(h=>h.owner==='ama-thumb'&&h.object==='key-bow')).toBe(true)
  })
  it('measures the printed skin and tests the hidden digit surfaces',()=>{
    for(const t of [1,25,105.5,131,158,179,206.5,240,258,334,399,510]){
      const a=act(t)
      const r=inspectWinding(a,station,true)
      expect(r.hits).toEqual([])
      expect(r.errors).toEqual([])
      expect(r.maxGap).toBeLessThan(1e-6)
      expect(r.maxSlip).toBeLessThan(1e-6)
      expect(r.ok).toBe(true)
    }
  },30000)
  it('preserves world-space intent through the edit, replay and free-camera checks',()=>{
    expect(cuts.map(a=>a[0])).toEqual([1,37,151,196,275,364,395,473])
    const s=still(334),original=poseFrom(s)
    expect(framing(334).lens).toBe('wind')
    expect(framing(220).lens).toBe('socket')
    expect(()=>settings(still(101,{shot:'hands'}))).toThrow()
    expect(()=>settings(still(256,{azimuth:18}))).toThrow()
    expect(()=>still(frames+.01)).toThrow()
    expect(()=>recipe.parse({...s,edit:{resistance:1.2}})).toThrow()
    for(const azimuth of [-15,8,131,180]){
      const q=poseFrom(still(334,{shot:'grip',azimuth,elevation:13}))
      expect(q.grip.right.wrist).toEqual(original.grip.right.wrist)
      expect(q.left.chain.b).toEqual(original.left.chain.b)
      expect(q.right.chain.b).toEqual(original.right.chain.b)
      expect(q.stance.feet.left.heel).toEqual(original.stance.feet.left.heel)
    }
    const loose=poseFrom({...s,edit:{resistance:.29,neck:[4,0,0]}})
    expect(loose.grip.center).toEqual(original.grip.center)
    expect(loose.grip.right.contacts[0]!.load).toBeLessThan(original.grip.right.contacts[0]!.load)
    expect(workingHands(loose,.278).surfaces.filter(a=>a.name==='palm')).toHaveLength(2)
    const check=inspectWinding({...original,drive:{...original.drive,depth:.01}},station)
    expect(check.ok).toBe(false)
    expect(inspectWinding(original,{...station,socket:{...socket,axis:turn(socket.axis,Y,8)}}).ok).toBe(false)
    expect(dist(original.support.offset,O)).toBeLessThan(1)
  },15000)
})
