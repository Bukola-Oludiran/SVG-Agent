import {describe,it,expect} from 'vitest'
import {dist,add,sub,dot,length,O,range} from '../src/construction/space'
import {buildTransfer,inspectTransfer,keySupport,clockKey,transferHands,weightTrack} from '../src/construction'
import {clash,collider,distanceTo} from '../src/construction/handoff/collisions'
import {held,gap,press,receivingPose} from '../src/construction/handoff/grip'
import {articulate} from '../src/construction/handoff/hand'
import {gesture,intent,sceneAt,response,frames,rate} from '../examples/life/key/score.mts'
import {still,poseFrom} from '../examples/life/key/recipe.mts'
import {lens} from '../examples/life/key/scene.mts'

describe('Load transfer in one registered prop frame',()=>{
  it('takes weight only after the approach and through the last pin',()=>{
    expect(()=>keySupport({...gesture(81),share:.1})).toThrow(/Settle ama/)
    expect(()=>keySupport({...gesture(93),share:.1})).toThrow(/Settle ama/)
    expect(()=>keySupport({...gesture(181),share:.7})).toThrow(/Settle oru/)
    expect(()=>keySupport({...gesture(133),giveOffset:[.001,0,0]})).toThrow(/Settle oru/)
    expect(()=>keySupport({...gesture(133),share:NaN})).toThrow()
    expect(()=>keySupport({...gesture(133),relax:.1})).toThrow(/palm/)
    expect(()=>keySupport({...gesture(133),share:1.4})).toThrow()
    expect(keySupport(gesture(82)).take.contacts.map(a=>a.part)).toEqual(['palm'])
    expect(keySupport(gesture(91.5)).take.contacts.map(a=>a.part)).toEqual(['palm'])
    expect(keySupport(gesture(110.5)).take.contacts.some(a=>a.part==='thumb')).toBe(false)
    const q=keySupport(gesture(111))
    expect(q.take.contacts.length).toBe(6)
    expect(q.give.contacts.length).toBe(2)
    expect(dot(q.give.contacts[0]!.normal,q.give.contacts[1]!.normal)).toBeCloseTo(-1)
    expect(q.take.load).toBe(0)
    expect(keySupport(gesture(170)).take.load).toBe(1)
    expect(keySupport(gesture(171)).give.contacts).toEqual([])
  })
  it('preserves reach, local pins, gravity and finger lengths under pressure',()=>{
    const frames=[1,43,63,82,91.5,98,110.5,111,129,160,170,171,184,214,240]
    const rows=frames.map(t=>inspectTransfer(sceneAt(t)))
    for(const r of rows){
      expect(r.hits).toEqual([])
      expect(r.ok).toBe(true)
      expect(r.force).toBeLessThan(1e-9)
      expect(r.moment).toBeLessThan(1e-9)
      expect(r.maxReach).toBeLessThan(1e-8)
      expect(r.maxSlip).toBeLessThan(1e-8)
      expect(r.maxGap).toBeLessThan(1e-8)
      for(const a of ['oru','ama'] as const){
        expect(Math.abs(r[a].across)).toBeLessThan(15)
        expect(r[a].wristAngle).toBeLessThan(30)
        const start=rows[0]![a].bones
        expect(start.length).toBe(15)
        expect(Math.max(...r[a].bones.map((x,i)=>Math.abs(x-start[i]!)))).toBeLessThan(1e-8)
      }
    }
    expect(rows[0]!.oru.contacts[0]!.compression).toBeGreaterThan(rows[10]!.oru.contacts[0]!.compression)
    expect(rows[10]!.ama.contacts[0]!.compression).toBeGreaterThan(rows[7]!.ama.contacts[0]!.compression)
  },30000)
  it('holds the working surfaces and mass still across a pressure study',()=>{
    const source=still(142,{shot:'hands'})
    const samples=[0,.04,.27,.44,.65,.9,1].map(share=>{
      const copy=structuredClone(source)
      copy.pose.cue.share=share
      return inspectTransfer(poseFrom(copy))
    })
    expect(source.pose.cue.share).toBeCloseTo(.27)
    const first=samples[0]!,last=samples.at(-1)!
    for(const q of samples){
      expect(q.ok).toBe(true)
      expect(q.center).toEqual(first.center)
      for(const role of ['oru','ama'] as const){
        expect(q[role].wrist).toEqual(first[role].wrist)
        expect(q[role].contacts.map(c=>c.world)).toEqual(first[role].contacts.map(c=>c.world))
      }
    }
    expect(last.ama.contacts[0]!.compression).toBeGreaterThan(first.ama.contacts[0]!.compression)
    expect(last.oru.contacts[0]!.compression).toBeLessThan(first.oru.contacts[0]!.compression)
  },20000)
  it('retains the exact contact on the supported skin when the patch spreads',()=>{
    const h=articulate('ama',held('ama')),before=gap(h,'palm')
    const q=press(h,'palm',1)
    expect(q.patch).toBeGreaterThan(1)
    expect(q.flatten).toBeGreaterThan(0)
    expect(distanceTo(before.point,collider(h.palm))).toBeLessThan(1e-8)
    const opened=articulate('ama',receivingPose(0))
    expect(()=>press(opened,'thumb',.75)).toThrow()
    expect(()=>press(h,'palm',2)).toThrow()
  })
  it('catches a premature fist through the stem and a raised tooth',()=>{
    const shape=clockKey().surfaces.map(collider)
    const s=held('ama')
    s.wrist=add(s.wrist,[.8,-1,0],.055)
    const hits=clash(articulate('ama',s).drawing.surfaces,shape)
    expect(hits.some(p=>p.object==='key-barrel')).toBe(true)
    const repeated=held('ama')
    expect(dist(s.wrist,repeated.wrist)).toBeCloseTo(.055*Math.hypot(.8,1))
    expect(clash(articulate('ama',repeated).drawing.surfaces,shape)).toEqual([])
    expect(range(10,i=>i+1).some(n=>{
      const early=held('ama')
      early.wrist=add(early.wrist,[.8,-1,0],.018*n)
      return clash(articulate('ama',early).drawing.surfaces,shape).some(p=>p.object==='key-small-bit')
    })).toBe(true)
  })
  it('uses a shared pivot for the wrist give, with no dependence on playback order',()=>{
    const rigid=weightTrack(intent,{fps:rate,count:frames,compliance:0})
    expect(dist(rigid(176).center,intent(176).center)).toBeLessThan(1e-8)
    expect(response(171).drop).toBeGreaterThan(response(110).drop)
    expect(response(175).angle*response(101).angle).toBeLessThan(0)
    const q=response(167.5)
    response(24);response(192)
    expect(response(167.5)).toEqual(q)
    expect(()=>weightTrack(intent,{fps:0,count:frames})).toThrow()
    const at=keySupport(gesture(172))
    expect(length(at.take.torque)).toBeGreaterThan(.1)
    expect(dist(at.give.torque,O)).toBe(0)
    expect(length(sub(at.local(at.mass),at.center))).toBeLessThan(1e-8)
  })
  it('replays a pose, keeps the same grip between cuts and produces valid ink',()=>{
    const source=still(92,{quality:'standard'})
    const copy=poseFrom(JSON.parse(JSON.stringify(source)))
    expect(copy.oru.report).toEqual(sceneAt(92,'standard').oru.report)
    expect(copy.ama.seat.joints).toEqual(sceneAt(92).ama.seat.joints)
    expect([66,67,111,112,160,161,193,194].map(t=>lens(t,'film')))
      .toEqual(['wide','hands','hands','wide','wide','hands','hands','wide'])
    expect(()=>buildTransfer({...source.pose,oru:{...source.pose.oru,pass:'ink'}})).toThrow(/same/)
    for(const azimuth of [0,153]){
      const output=transferHands(copy,{azimuth,scale:329})
      expect(output.art).not.toMatch(/NaN|Infinity|undefined/)
      expect(output.art).toContain('data-model="pad-grip-v1"')
      expect(output.hits['key-bow']).toBeGreaterThan(80)
      expect(output.hits['key-barrel']).toBeGreaterThan(150)
    }
  },15000)
})
