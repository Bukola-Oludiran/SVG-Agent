import {describe,it,expect} from 'vitest'
import {type V,dist,cross,length,sub} from '../src/construction/space'
import {type Solid} from '../src/construction/contact/solids'
import {matchPalm} from '../src/construction/performance/correspondence'
import {prepare} from '../examples/life/return/guards.mts'
import {exchange,perform} from '../src/construction/performance/actions'
import {bind,owners,runner} from '../src/construction/performance/custody'
import {walking,plant,stride,markAt} from '../src/construction/performance/feet'
import {placement} from '../src/construction/travel/course'
import {act,recipe} from '../examples/life/return/score.mts'
import {registration} from '../examples/life/return/audit.mts'
import {historical,runAgain,slipped} from '../examples/life/return/controls.mts'
import {page,useOwners,inspectRange} from '../examples/life/return/recipe.mts'
import {check} from '../examples/life/return/set.mts'
import {returnCommand} from '../src/tools/return-cli'

describe('One exchange, either actor',()=>{
  it('converts between numbered drawings and the series clock',()=>{
    for(const carrier of ['ama','oru'] as const){
      const x=recipe({carrier}),plan=owners(x)
      expect(plan.owners[1]).toEqual({actor:carrier,socket:'right',frame:39})
      expect(useOwners(plan)).toBe(carrier)
      expect(bind(plan,x)).toEqual(x)
      expect(()=>bind({...plan,owners:[...plan.owners].reverse()},x)).toThrow()
      expect(()=>runner(x,x.clear-1)).toThrow()
      expect(runner(x,x.clear)).toEqual({carrier})
    }
  })
  it('validates edits and continuity instructions',()=>{
    expect(()=>recipe({delay:7})).toThrow()
    expect(()=>recipe({delay:-1})).toThrow()
    expect(()=>recipe({delay:1.5})).toThrow()
    expect(()=>exchange({...recipe(),close:40},41)).toThrow()
    expect(()=>exchange({...recipe(),give:{actor:'oru',grip:'shaft'}},22)).toThrow()
    expect(()=>page.parse({include:['Sky','Sky']})).toThrow()
    expect(()=>returnCommand('tower',{out:'.'})).toThrow()
    expect(()=>returnCommand('unknown',{check:'true'})).toThrow()
    expect(()=>returnCommand('river',{owners:'missing.json',carrier:'ama'})).toThrow()
    expect(()=>returnCommand('tower',{check:'true',through:'242'})).toThrow()
  })
  it('keeps a loaded hand on the metal and refuses an early release',()=>{
    const f=act(36)
    expect(f.load.share).toBeGreaterThan(0)
    expect(f.load.share).toBeLessThan(1)
    expect(f.lead.actor.grip.right.contacts).toHaveLength(3)
    expect(f.other.actor.grip.left.contacts).toHaveLength(6)
    const seat=f.lead.actor.left.seat
    const hand={wrist:seat.wrist,basis:seat.frame,spec:seat.hand.spec}
    expect(()=>perform(f.lead.stance.job,{prop:f.key,load:f.load,other:{hand},release:{hand}})).toThrow(/supporting/)
  })
  it('retimes the release locally and leaves the heel and camera anchors alone',()=>{
    for(const t of [1,39,52,60,79,125,234]){
      const a=act(t),b=act(t,{delay:6})
      expect(a.load.share).toBe(b.load.share)
      expect(a.lead.marks.left.at).toEqual(b.lead.marks.left.at)
      expect(a.other.marks.right.at).toEqual(b.other.marks.right.at)
      expect(a.lead.eye).toEqual(b.lead.eye)
      if(t<=40||t>=79){
        expect(a.lead.actor.job.pose.points).toEqual(b.lead.actor.job.pose.points)
        expect(a.other.actor.job.pose.points).toEqual(b.other.actor.job.pose.points)
      }
      if(t===60)expect(dist(a.key.center,b.key.center)).toBeGreaterThan(.01)
      if(t===52){expect(a.load.cradle).toBe(0);expect(b.load.cradle).toBeGreaterThan(0)}
    }
  },40000)
  it('transfers the role into the existing travel solver',()=>{
    expect(runAgain().map(q=>q.ok)).toEqual([true,true])
  },30000)
  it('tests a named grip mark even when the nearest metal gap is zero',()=>{
    for(const carrier of ['ama','oru'] as const)expect(slipped({carrier}).detected).toBe(true)
  },30000)
  it('keeps the older hidden collision as a failing control',()=>{
    const result=historical()
    expect(result.ok).toBe(false)
    expect(result.hits).toContainEqual(expect.objectContaining({part:'coat-skirt',object:'upper coat'}))
    expect(result.unchecked).toEqual(['scenery','feet'])
  },30000)
})
describe('Marks in set space',()=>{
  it('retains the pivot when the actor turns, and changes it only after flight',()=>{
    const start=plant(1,2,170),end=plant(2,3,-170)
    const right={start,steps:[stride(end,[5,9,14,18])]},left={start:plant(-1,-2,12),steps:[]}
    for(const t of [1,5,8,9,12,14,15,19]){
      const a=walking({right,left},t,placement([-1,0,3],120))
      const b=walking({right,left},t,placement([3,0,-1],-26))
      expect(dist(a.right.heel,b.right.heel)).toBeLessThan(1e-8)
      expect(a.right.slip).toBeLessThan(1e-8)
      expect(a.right.print.i).toBe(t>=14?1:0)
      expect(a.right.foot.ground==='air').toBe(t>9&&t<14)
    }
    expect(()=>markAt({...right,steps:right.steps.concat(right.steps)},8)).toThrow()
  })
  it('projects the same key and contact through both cameras',()=>{
    for(const carrier of ['oru','ama'] as const)for(const t of [34,230,239]){
      const f=act(t,{carrier})
      expect(registration(f).every(v=>v.pixels<1e-6)).toBe(true)
      if(t>=230){
        expect(f.touch?.first.actor).toBe(carrier)
        expect(f.touch?.gap).toBe(0)
        const q=check(f,{exact:false})
        expect(q.touch).toHaveLength(2)
        expect(q.touch!.every(c=>c.gap<1e-7)).toBe(true)
        expect(q.unchecked).toContain('surfaces')
      }
    }
  },40000)
  it('keeps both palm surfaces when the hand changes section density',()=>{
    const palm=(t:number)=>prepare(act(t)).pair[1].left.find(s=>s.id==='palm')!
    const area=(s:Solid)=>{
      const {indices,pos,solid}=s.mesh()
      const p=(j:number):V=>[pos[indices[j]!]!,pos[indices[j]!+1]!,pos[indices[j]!+2]!]
      let sum=0
      for(let k=0;k<solid;k+=3)sum+=length(cross(sub(p(k+1),p(k)),sub(p(k+2),p(k))))*.5
      return sum
    }
    const before=palm(78.5),after=palm(79)
    expect(after.mesh().solid).toBe(3*before.mesh().solid)
    for(const [a,b] of [[before,after],[after,before]] as const){
      const [p,q]=matchPalm(a,b)
      expect(p.mesh().solid).toBe(q.mesh().solid)
      expect(area(p)).toBeCloseTo(area(a),10)
      expect(area(q)).toBeCloseTo(area(b),10)
    }
  },30000)
  it('checks intervening draws while a hand leaves the key and while fingers meet',()=>{
    for(const [carrier,delay,first]of [['oru',0,52],['ama',6,58],['oru',0,229],['ama',6,78]] as const){
      const q=inspectRange({carrier,delay},first,first+1,2)
      expect(q.faults).toEqual([])
      expect(q.samples).toBe(3)
      expect(q.intervals).toBe(2)
    }
  },300000)
})
