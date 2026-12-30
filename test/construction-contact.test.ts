import {describe,it,expect} from 'vitest'
import {dist,sub,type V} from '../src/construction/space'
import {violation,sweep} from '../src/construction/contact/rules'
import {closestSweep,trace,transit} from '../src/construction/contact/transit'
import {checkPanels} from '../src/construction/contact/panels'
import {envelope} from '../src/construction/contact/envelope'
import {running} from '../src/construction/travel/runner'
import {connectArm} from '../src/construction/handoff/reach'
import {openArms} from '../src/construction/response/support'
import {actors} from '../examples/life/keeper/acting.mts'
import {garments} from '../examples/life/keeper/ink.mts'
import {alternate,frameAt} from '../examples/life/keeper/timeline.mts'
import {contacts} from '../examples/life/keeper/contact.mts'
import {inspectRange} from '../examples/life/keeper/sweep.mts'
import {shot} from '../examples/life/poses.mts'

describe('Hand clearance and pressure',()=>{
  it('distinguishes separation, touch, locked support and penetration',()=>{
    expect(violation({kind:'clear',gap:0,margin:.01})).toBe('inside margin')
    expect(violation({kind:'clear',gap:.02,margin:.01})).toBeUndefined()
    expect(violation({kind:'clear',gap:NaN,margin:0})).toBeTruthy()
    expect(violation({kind:'touch',gap:0})).toBeUndefined()
    expect(violation({kind:'touch',gap:.02})).toBeTruthy()
    const load={kind:'support' as const,gap:0,slip:0,load:.5}
    expect(violation(load)).toBeUndefined()
    expect(violation({...load,slip:.001})).toBe('slip')
    expect(violation({...load,load:0})).toBe('lost pressure')
    expect(violation(load,true)).toBe('crossing')
  })
  it('catches tunnelling between two clear endpoints while allowing an offset pass',()=>{
    const p=(x:number,y=0)=>({part:'glove',at:[x,y,0] as V,r:.12})
    expect(closestSweep(p(-1),p(2),p(0),p(0))).toEqual({t:1/3,gap:-.24})
    expect(closestSweep(p(-1,.4),p(2,.4),p(0),p(0)).gap).toBeCloseTo(.16)
    expect(closestSweep(p(-1),p(2),p(1),p(-2)).gap).toBeLessThan(0)
    expect(closestSweep(p(1),p(1),p(0),p(0)).gap).toBeCloseTo(.76)
    expect(()=>closestSweep(p(NaN),p(1),p(0),p(0))).toThrow()
    expect([...sweep(401,402,4)]).toEqual([401,401.25,401.5,401.75,402])
    expect(()=>[...sweep(1,3,0)]).toThrow()
  })
  it('finds the original jacket piercing on the ink mesh and solves the same bad direction',()=>{
    const f=frameAt(431),pair=actors(f),p=pair.o
    const a=p.actor
    // Measured in actor coordinates on the old frame. Reconstruct the
    // original bad placement independently of the corrected score.
    const wrist:V=[.3207487414,4.8533057259,.5845638687],pole:V=[.7281857762,4.8303725527,-.3250657755]
    const grip=openArms('oru',a.right.seat.hand.spec,{...a.left.seat.hand.spec,wrist,basis:{
      x:[-.3560869133,-.9244752993,-.1361893214],y:[-.4086737223,.0230027819,.9123906294],
      z:[-.8403498669,.3805473599,-.3859997514]}})
    const l=connectArm(a.stance.job,grip.left,pole),r=connectArm(l.job,grip.right,a.right.chain.b)
    const bad={left:{...l,job:r.job,v:r.v},right:r,v:r.v,job:r.job,grip}
    const hits=checkPanels(bad,garments(f,p),false)
    expect(l.report.error).toBeLessThan(1e-7)
    expect(hits.some(h=>h.side==='left'&&h.object==='torso'&&h.part==='gauntlet')).toBe(true)
    expect(hits.some(h=>h.side==='left'&&h.object==='torso'&&h.part==='thumb')).toBe(true)
    const body=envelope(a.v)
    expect(body.gap(wrist)).toBeLessThan(0)
    expect(body.gap(a.left.chain.c)).toBeGreaterThan(0)
    const drive={...p.drive,finish:{...p.drive.finish!,left:{swing:-6.367843,bend:104.127606,out:.015796,
      inward:-1.975014,twist:-26.750453,curl:.205632}}}
    const fixed=running(shot('oru',22,0,{azimuth:p.plate.azimuth,elevation:p.plate.elevation}),p.m,drive)
    expect(fixed.clearance.left.before).toBeLessThan(-.25)
    expect(fixed.clearance.left.after).toBeGreaterThanOrEqual(.012)
    expect(fixed.left.report.error).toBeLessThan(1e-7)
    expect(checkPanels(fixed,garments(f,p),false)).toEqual([])
    expect(contacts(f,pair).problems).toEqual([])
  },15000)
  it('moves the loaded hand in its prop frame without slip and keeps the free hand out of the teeth',()=>{
    for(const t of [1,121,245,409,431,452.5,481.5,583,636,998]){
      const f=frameAt(t),pair=actors(f),c=contacts(f,pair)
      expect(c.crossings,t.toString()).toEqual([])
      expect(c.problems).toEqual([])
      expect(c.key.map(q=>q.part)).toEqual(['thumb','index','middle'])
      expect(c.key.every(q=>q.gap<1e-7&&q.slip<1e-7&&q.pressure>0)).toBe(true)
      expect(c.arms.every(q=>q.after>=.012)).toBe(true)
      if(t===245)expect(pair.a.actor.clearance.right.amount).toBeGreaterThan(0)
      if(t===636)expect(pair.a.actor.clearance.right.amount).toBe(0)
    }
  },30000)
  it('uses the same 3D pose for every ink pass and camera, including random access',()=>{
    const f=frameAt(431),q=actors(f)
    for(const pass of ['lines','flat','shadows','silhouette','color'] as const){
      const m=actors(frameAt(431,alternate),{quality:'standard',pass})
      expect(m.o.actor.left.report).toEqual(q.o.actor.left.report)
      expect(m.a.actor.right.report).toEqual(q.a.actor.right.report)
      expect(m.a.actor.grip.center).toEqual(q.a.actor.grip.center)
      expect(m.o.plate.project(m.o.actor.left.chain.c)).not.toEqual(q.o.plate.project(q.o.actor.left.chain.c))
    }
    const m=actors(frameAt(452.5))
    expect(transit(trace(m.a.actor,true),trace(actors(frameAt(453)).a.actor,true)).ok).toBe(true)
    expect(()=>transit(trace(m.a.actor,true),trace(m.a.actor,false))).toThrow()
    expect(actors(f).o.actor.left.chain.c).toEqual(q.o.actor.left.chain.c)
  },12000)
  it('keeps hand acceleration low on the lift and release without skipping shot boundaries',()=>{
    const hand=(t:number)=>actors(frameAt(t)).a.actor.left.chain.c
    const v=sub(hand(453),hand(452)),w=sub(hand(454),hand(453))
    expect(dist(v,w)).toBeLessThan(.04)
    const r=inspectRange(464,467,2)
    expect(r.ok).toBe(true)
    expect(r.drawings).toBe(4)
    expect(r.samples).toBe(6)
    expect(r.intervals).toBe(4)
    expect(r.keyPads).toBe(18)
    expect(r.minimumSweep).toBeGreaterThan(0)
    expect(inspectRange(175,178,2).drawings).toBe(0)
    expect(()=>inspectRange(432,401,1)).toThrow()
  },20000)
})
