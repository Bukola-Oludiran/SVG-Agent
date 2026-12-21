import {describe,expect,it} from 'vitest'
import {constructDrawing,prepareDrawing,readGaps,gapSchema,studyAction,type ConstructionPlan,type GapRequest} from '../src/construction'
const request:GapRequest={id:'lane',from:'left-box',to:'right-*',minPercent:10}
const pair=(x=2,y=0):ConstructionPlan=>({
 size:800,camera:{azimuth:0,elevation:0,projection:'orthographic',span:8,target:[0,0,0]},
 items:[
  {type:'solid',id:'left',shape:'box',size:[2,2,.5],at:[-1,0,0]},
  {type:'solid',id:'right',shape:'box',size:[2,2,.5],at:[x,y,1]}
 ],gaps:[request]
})
const gap=(x=2,y=0)=>prepareDrawing(pair(x,y)).board.report.gaps![0]!
describe('Construction | projected gaps',()=>{
 it('uses actual silhouettes, page width and distance to edges or corners',()=>{
    const direct=gap()
    expect(direct.percent).toBeCloseTo(12.5)
    expect(direct.within).toBe(true)
    expect(direct.px).toBeCloseTo(100)
    expect(gap(2,3).px).toBeCloseTo(100*Math.SQRT2)
    const page=constructDrawing(pair(1.5))
    expect(page.report.evidence.some(e=>e.method==='air-gaps'&&e.state==='attention')).toBe(true)
 })
 it('distinguishes disjoint solids from a clear silhouette, including a crossing without contained corners',()=>{
    expect(gap(1).px).toBe(0)
    expect(gap(-.24).px).toBe(0)
    const p=pair()
    p.items=[{type:'solid',shape:'box',id:'left',size:[.2,6,.2]},{type:'solid',shape:'box',id:'right',size:[6,.2,.2],at:[0,0,2]}]
    expect(prepareDrawing(p).board.report.gaps![0]!.px).toBe(0)
    p.items[1]={type:'solid',shape:'box',id:'right',size:[.1,.4,.1],at:[0,0,-2]}
    expect(prepareDrawing(p).board.report.gaps![0]!.px).toBe(0)
 })
 it('does not turn an unknown surface into a passing gap',()=>{
    expect(()=>readGaps(prepareDrawing(pair()).board.faces,[{...request,from:'lost'}],800)).toThrow(/No projected/)
    expect(()=>gapSchema.parse({...request,from:'*'})).toThrow()
    expect(()=>prepareDrawing({...pair(),gaps:[request,request]})).toThrow()
    expect(prepareDrawing({...pair(),layers:['gesture']}).board.report.gaps).toBeUndefined()
 })
 it('rejects a selected rough which closes an approved gap',()=>{
    const p:ConstructionPlan={camera:{azimuth:47,elevation:11,distance:20},items:[{type:'figure',id:'runner',phase:'airborne',support:'none',forward:16}]}
    const options={intent:'drive' as const,strength:1}
    const chosen=studyAction(p,options)
    expect(chosen.selected).not.toBe('original')
    const target=prepareDrawing(chosen.plan).board.attachments.get('runner')!.get('skull')!.at
    p.items.push({type:'solid',id:'post',shape:'box',size:[.1,.1,.1],at:target})
    p.gaps=[{id:'hair',from:'runner-head-cranium',to:'post-box',minPercent:.5}]
    expect(prepareDrawing(p).board.report.gaps![0]!.within).toBe(true)
    expect(()=>studyAction(p,{...options,take:chosen.selected})).toThrow(/unavailable/)
 })
})

