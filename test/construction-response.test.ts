import {describe,it,expect} from 'vitest'
import {dist} from '../src/construction/space'
import {timing,cameraTrack} from '../src/construction/response/take'
import {palmPoint} from '../src/construction/response/support'
import {facialPose,focusMark} from '../src/construction/response/acting'
import {act} from '../examples/life/answer/score.mts'
import {lens,land,bells,cuts,alternate,takeSpec} from '../examples/life/answer/timeline.mts'
import {revision} from '../examples/life/answer/revision.mts'
import {inspect,landmarks} from '../examples/life/answer/inspect.mts'
import {recipe,still,inspectStill} from '../examples/life/answer/recipe.mts'

describe('On the Sixth Stroke',()=>{
  it('protects both sides of a retime and never reverses the action',()=>{
    const key={start:149,arrive:165,depart:183,end:216}
    for(const delay of [-15,-6,0,9,13,32]){
      const at=timing({...key,delay})
      expect(at(148)).toBe(148)
      expect(at(149)).toBe(149)
      expect(at(165+delay)).toBe(165)
      expect(at(178+delay)).toBe(178)
      expect(at(183+delay)).toBe(183)
      expect(at(216)).toBe(216)
      const samples=Array.from({length:701},(_,i)=>at(148+i*.1))
      expect(samples.slice(1).every((s,i)=>s>samples[i]!)).toBe(true)
    }
    expect(()=>timing({...key,delay:33})).toThrow()
    expect(()=>timing({...key,delay:-16})).toThrow()
  })
  it('does not blend camera keys through an edit',()=>{
    expect(cuts.map(c=>lens(c.start).view)).toEqual(cuts.map(c=>c.keys[0]!.view))
    for(let i=1;i<cuts.length;i++){
      const k=cuts[i]!.start
      expect(lens(k-1).id).not.toBe(lens(k).id)
      expect(lens(k-1).view).toEqual(cuts[i-1]!.keys.at(-1)!.view)
    }
    expect(()=>lens(0)).toThrow()
    expect(()=>lens(601)).toThrow()
    expect(()=>cameraTrack([...cuts,...cuts],600)).toThrow()
    expect(()=>cameraTrack(cuts.slice(1),600)).toThrow()
  })
  it('includes both cuts and only the affected levels',()=>{
    const r=revision({},alternate)
    expect(r.rows).toBe(144)
    expect([149,150,174,175,215,216,311,312,389,390].map(t=>r.level(t)))
      .toEqual(['none','Oru','Oru','Oru','Oru','none','none','all','all','none'])
    expect(revision({},{}).rows).toBe(0)
    expect(revision({energy:.5},{energy:1}).rows).toBe(33)
    expect(revision({energy:.5},alternate).rows).toBe(144)
    expect(revision(alternate,{}).rows).toBe(144)
    expect(()=>takeSpec.parse({hold:1.5})).toThrow()
    expect(()=>takeSpec.parse({missing:3})).toThrow()
  })
  it('retimes one reaction across the cut and keeps the clock and Ama still in time',()=>{
    for(const t of [164,174,175,191,201]){
      const a=act(t),b=act(t,{edit:alternate})
      expect(b.o.t).toBeLessThan(t)
      expect(b.a.job.pose).toEqual(a.a.job.pose)
      expect(b.drive).toEqual(a.drive)
      expect(b.q.toes).toEqual(a.q.toes)
      expect(b.aBeat).toEqual(a.aBeat)
    }
    expect(act(175,{edit:alternate}).o.t).toBe(166)
  })
  it('keeps both eyes and the pose in place when the camera moves',()=>{
    for(const t of [312,351,354,360,380,389]){
      const a=act(t),b=act(t,{edit:alternate})
      expect(b.frame.azimuth).toBeCloseTo(a.frame.azimuth-10,8)
      expect(landmarks(a)).toEqual(landmarks(b))
      expect(focusMark(a.o.v,a.oBeat.focus)).toEqual(focusMark(b.o.v,b.oBeat.focus))
      expect(facialPose(b.aBeat)).toEqual(facialPose(a.aBeat))
    }
    const a=act(500)
    expect(facialPose({...a.aBeat,blink:1}).mouth).toBe(facialPose({...a.aBeat,blink:0}).mouth)
  })
  it('interpolates on both triangles, wraps around a closed palm and rejects off-skin marks',()=>{
    const f=(x:number,y:number)=>palmPoint([[[0,0,0],[0,1,0],[0,2,0]],[[1,0,0],[1,1,1],[1,2,0]]],[x,y])
    expect(f(.25,.25)).toEqual([.25,.75,.25])
    expect(f(.75,1/12)).toEqual([.75,.25,.25])
    expect(f(.5,5/6)).toEqual([.5,1,0])
    expect(()=>f(1,0)).toThrow()
    expect(()=>f(0,1)).toThrow()
  })
  it('transfers both feet to the visible glove and retains the winding key',()=>{
    expect(land).toBe(bells.at(-1))
    for(const t of [1,172,173,193,282,353,354,355,360,376,389,448,520,600]){
      const m=inspect(act(t))
      expect(m.problems).toEqual([])
      expect(m.key).toHaveLength(3)
      for(const foot of m.soles){
        if(t<land)expect(foot.gap).toBeGreaterThan(.01)
        else expect(Math.max(foot.gap,foot.slip)).toBeLessThan(1e-8)
      }
    }
    const a=act(360),b=act(360,{edit:{energy:.5}})
    expect(b.o.yieldBy).toBeCloseTo(a.o.yieldBy*.5,8)
    expect(dist(b.q.toes[0]!,a.q.toes[0]!)).toBeGreaterThan(.1)
    expect(inspect(b).ok).toBe(true)
  },30000)
  it('round trips direction and rejects invalid ranges or level lists',()=>{
    const job=still(385)
    expect(recipe.parse(JSON.parse(JSON.stringify(job)))).toEqual(job)
    expect(inspectStill(job).ok).toBe(true)
    expect(()=>recipe.parse({...job,include:['Oru','Oru']})).toThrow()
    expect(()=>recipe.parse({...job,include:['Ghost']})).toThrow()
    expect(()=>recipe.parse({...job,t:601})).toThrow()
    expect(()=>recipe.parse({...job,t:24.5})).toThrow()
    expect(()=>recipe.parse({...job,edit:{energy:0}})).toThrow()
  },12000)
})
