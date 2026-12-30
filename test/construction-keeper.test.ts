import {describe,it,expect} from 'vitest'
import {X,Y,Z,dist,turn,add} from '../src/construction/space'
import {docking} from '../src/construction/keeper/dock'
import {backbone,flipper,profile} from '../src/construction/keeper/leviathan'
import {approach,keeperTime} from '../src/construction/keeper/ratchet'
import {fishBody,starts,plume} from '../src/construction/keeper/shoal'
import {frames,alternate,frameAt,shots,recipe as take} from '../examples/life/keeper/timeline.mts'
import {oru,ama,walk} from '../examples/life/keeper/crossing.mts'
import {act} from '../examples/life/keeper/scene.mts'
import {ranges,inspect} from '../examples/life/keeper/inspect.mts'
import {recipe,still} from '../examples/life/keeper/recipe.mts'
import {revision} from '../examples/life/keeper/revision.mts'
import {chase,framing} from '../examples/life/passage/score.mts'

describe('Through the moon gate',()=>{
  it('holds the final pose and eye line at the cut',()=>{
    const old=chase(framing(750))
    const next=act(1,{edit:alternate}).pair!
    for(const id of ['o','a'] as const){
      expect(next[id].actor.v.head).toEqual(old[id].actor.v.head)
      expect(next[id].focus).toEqual(old[id].focus)
      expect(next[id].actor.right.chain.c).toEqual(old[id].actor.right.chain.c)
    }
  })
  it('brakes into fixed, distinct prints and transfers weight without sliding',()=>{
    for(const a of [false,true]){
      const run=a?ama:oru
      const at=walk(run.at,a),enter=walk(run.at-1e-5,a)
      expect(dist(at.place.world(at.root),enter.place.world(enter.root))).toBeLessThan(.0001)
      const begin=walk(run.flatAt,a)
      const end=walk(636,a)
      for(const foot of ['left','right'] as const){
        expect(begin.feet[foot].ground).toBe('flat')
        for(const part of ['toe','heel'] as const)
          expect(dist(begin.place.world(begin.feet[foot][part]),end.place.world(end.feet[foot][part]))).toBeLessThan(1e-9)
      }
      expect(dist(begin.root,end.root)).toBeGreaterThan(.04)
      expect(dist(begin.feet.left.toe,begin.feet.right.toe)).toBeGreaterThan(.78)
    }
    expect(ama.land).toBeGreaterThan(oru.land)
  })
  it('keeps the bow seated for both the late lift and the loose recovery',()=>{
    for(const t of [1,43,124,145,401,411,413,415,429,449,488,601,602,637,648,984,1080]){
      const m=inspect(act(t))
      expect(m.problems).toEqual([])
      expect(m.key.every(p=>p.pressure>0&&p.gap<1e-8)).toBe(true)
      expect(m.key).toHaveLength(3)
      expect(m.people[1]!.wrist).toBeLessThan(42)
    }
  })
  it('supports moving attachment frames, including depth and changes of scale',()=>{
    const a={x:X,y:Y,z:Z},b={x:turn(X,Y,36),y:Y,z:turn(Z,Y,36)}
    const q=docking(a,b,[1,0,1],[14,-3,12],[0,0,3],4)
    expect(q.miss).toBeCloseTo(3,10)
    expect(dist(q.tip,add(q.goal,b.z,3))).toBeLessThan(1e-9)
    expect(dist(q.at(X),q.at(Y))).toBeCloseTo(4*Math.SQRT2)
    expect(()=>docking(a,{x:X,y:Y,z:X},Y,Z,X,1)).toThrow()
    expect(()=>docking(a,b,Y,Y,X,-1)).toThrow()
    expect(()=>approach(1,2,1,4,5)).toThrow()
  })
  it('makes two failed contacts, transfers a spark and releases the catch',()=>{
    for(const edit of [{},alternate]){
      for(const q of ranges){
        for(const t of [q.land-1,q.land,q.leave,q.leave+1]){
          const m=inspect(act(t,{edit}))
          expect(m.problems).toEqual([])
          expect(m.touch).toBe(t===q.land||t===q.leave)
          if(m.touch)expect(m.pixels).toBeLessThan(.001)
          else expect(m.miss).toBeGreaterThan(1e-6)
        }
      }
    }
    for(const t of [1,349,386,760])expect(keeperTime(t).minute).toBe(-6)
    expect(keeperTime(779).locked).toBe(false)
    expect(keeperTime(783).minute).toBeGreaterThan(0)
    expect(keeperTime(796).minute).toBe(0)
    expect(keeperTime(1080).hour).toBe(180)
  })
  it('does not stretch the spine, either fin or the flying fish during a bank',()=>{
    for(const time of [151,272,688,831,913,994,1058,1080]){
      const swim={time,wake:1,pitch:-3,yaw:.5,roll:9,flex:1.32}
      const rig=backbone(swim)
      expect(rig.maxStretch).toBeLessThan(1e-8)
      expect(flipper(swim,1).maxStretch).toBeLessThan(1e-8)
      expect(flipper(swim,-1).maxStretch).toBeLessThan(1e-8)
      expect(fishBody(time,.45,30).maxStretch).toBeLessThan(1e-8)
      const v=profile(swim)
      expect(v.uv(X).at(1,2)[0]).toBeCloseTo(v.pt([2,2,0])[0])
    }
    expect(starts(48)).toEqual(starts(48))
    expect(()=>starts(.75)).toThrow()
    const first=starts(8)[0]!
    expect(plume(first,first.birth+first.apex).p[1]).toBeLessThan(-150)
  })
  it('revises only selected shots, including when the edit mask itself changes',()=>{
    const sub=take.parse({only:['offer','spark'],orbit:8,lift:-3})
    const revised=revision({},sub)
    expect(revised.rows).toBe(131)
    expect(revised.level(520)).toBe('all')
    expect(revised.level(521)).toBe('none')
    expect(revised.level(597)).toBe('all')
    expect(revision(sub,{...sub,only:['spark']}).rows).toBe(55)
    expect(revision(sub,sub).rows).toBe(0)
    expect(revision({},{shoal:13}).rows).toBe(149)
    expect(revision({},alternate).rows).toBe(frames-70)
    expect(frameAt(550,sub).angle).toBe(frameAt(550).angle)
    expect(frameAt(636,sub).angle).toBeCloseTo(frameAt(636).angle+8)
    expect(shots.reduce((n,[,i,j])=>n+j-i+1,0)).toBe(frames)
  })
  it('rejects invalid settings and ambiguous Xsheet selections',()=>{
    for(const bad of [{t:0},{t:1.5},{t:1081},{include:['Pip','Pip']},{quality:'rough'},{edit:{shoal:4}},{edit:{yaw:50}},
      {edit:{only:['door']}},{edit:{only:['eye','eye']}},{edit:{only:[]}},{edit:{shot:'eye'}}])
      expect(()=>recipe.parse({...still(1),...bad})).toThrow()
  })
})
