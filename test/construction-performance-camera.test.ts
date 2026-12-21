import {describe,expect,it} from 'vitest'
import {directScene} from '../src/construction/scene'
import {compositionDrafts,composeDrawing,soloView} from '../src/construction/composition'
import {stageConstruction} from '../src/construction/staging'
import {reframe} from '../src/construction/exchange'
import {figureItem} from '../src/construction/pose'
import {camera,type V,distance2} from '../src/construction/space'
import {type ConstructionPlan,prepareDrawing} from '../src/construction'
const actor=figureItem.parse({type:'figure',id:'lead',neck:{},leftArm:{spread:65},head:[22,0,0],garment:'unitard'})
const plan:ConstructionPlan={camera:{projection:'orthographic'},items:[actor,
   {type:'solid',id:'package',shape:'box',at:[3,2.6,2],size:[.81,.57,.53]},
   {type:'solid',id:'top',shape:'ellipsoid',mount:{item:'package',pin:'origin'},at:[0,.37,0],size:[.23,.36,.43]},
   {type:'solid',id:'tag',shape:'box',mount:{item:'top',pin:'origin'},at:[0,.23,0],size:[.11,.18,.03]}]}
describe('Drawing lessons | Two centers of interest',()=>{
 it('reproduces the earlier view, fits both subjects and keeps the entire rig fixed',()=>{
    const prev=structuredClone(plan)
    const first=composeDrawing(plan,{partner:'package'},soloView)
    expect(first.best.view).toEqual(stageConstruction(plan).plan.camera)
    const shot=directScene(plan,{partner:'package'})
    expect(shot.group).toEqual(['package','top','tag'])
    expect(shot.ranked.length).toEqual(25)
    expect(shot.plan.items).toBe(plan.items)
    expect(plan).toEqual(prev)
    const lens=camera(shot.plan.camera),cloud:V[]=[]
    prepareDrawing(shot.plan,cloud)
    expect(cloud.length).toBeGreaterThan(200)
    const max=cloud.reduce((a,v)=>Math.max(a,...lens.plot(v).map(Math.abs)),0)
    expect(max).toBeLessThanOrEqual(.901)
    const pick=directScene(plan,{partner:'package',pick:shot.best.id,interaction:'touch'})
    expect(pick.plan.camera).toEqual(shot.plan.camera)
    expect(pick.best.interval).toEqual(null)
 },20000)
 it('preserves foreshortening in a tighter frame, including a rolled and shifted lens',()=>{
    const points:V[]=[[-1,.41,1],[.6,1.32,-1],[1,.1,2]]
    for(const projection of ['orthographic','perspective'] as const){
      const a=camera({projection,distance:18,span:9,fov:45,roll:21,shift:[.1,.16]})
      const b=camera(reframe(a.view,points))
      expect(b.eye).toEqual(a.eye)
      const lengths=points.map((v,i)=>distance2(b.plot(v),b.plot(points[(i+1)%3]!))/distance2(a.plot(v),a.plot(points[(i+1)%3]!)))
      expect(lengths[0]).toBeCloseTo(lengths[1]!,10)
      expect(lengths[2]).toBeCloseTo(lengths[1]!,10)
      expect(lengths[0]).toBeGreaterThan(1)
      expect(Math.max(...points.flatMap(v=>b.plot(v).map(Math.abs)))).toBeCloseTo(.911,8)
    }
 })
 it('requires an unambiguous leading figure and a separate partner',()=>{
   expect(()=>compositionDrafts(plan,{partner:'lead'})).toThrow(/another/)
   expect(()=>compositionDrafts({...plan,items:[...plan.items,{...actor,id:'second'}]},{partner:'package'})).toThrow(/lead figure/)
   expect(()=>reframe(camera({projection:'curvilinear'}).view,[[0,0,0]])).toThrow(/central/)
 })
})


import {example} from '../src/construction'
import {handoff} from '../examples/construction/performance/handoff.mts'
import {dist} from '../src/construction/space'
import {story} from '../examples/construction/performance/courier.mts'
import {oru} from '../examples/construction/performance/render.mts'
describe('Drawing lessons | Illustrated scenes',()=>{
 it('keeps the historical outfit and the watchmaker below the extended scene cap',()=>{
   const {plan,palm,goal}=handoff()
   expect(plan.items.length).toBeLessThanOrEqual(128)
   const {board}=prepareDrawing({...plan,layers:['values'],spot:undefined})
   const end=board.attachments.get('bit-1')!.get('origin')!.at
   expect(dist(end,goal)).toBeLessThan(1e-6)
   expect(end[1]-palm[1]).toBeGreaterThan(.34)
   expect(dist(end,(board.report.controls.ama!['head-gaze-target'] as {world:V}).world)).toBeLessThan(1e-6)
   expect(board.faces.length).toBeLessThanOrEqual(board.faceLimit)
   const historic=prepareDrawing({...example('key-flight').plan,layers:['values'],spot:undefined})
   expect(historic.board.faces.length).toBeLessThanOrEqual(historic.board.faceLimit)
   expect(historic.board.faceLimit).toBe(160000)
 },20000)
 it('inspects both hands before a fall and reports the foot overlap',()=>{
   const take=directScene(story(oru(),'fall','right'),{partner:'pip',lead:'right'})
   expect(take.ranked[0]!.open).toBe(false)
   expect(take.best.open&&take.best.faces).toBe(true)
   expect(take.checks.length).toBeGreaterThan(0)
 },20000)
})

