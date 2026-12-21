import {describe,expect,it} from 'vitest'
import {compileToSvg} from '../src/compile/resolve'
import {xmlToDocument} from '../src/ir/xml'
import {studySource,planSchema} from '../src/construction/source'
import {constructDrawing,prepareDrawing,inkSurfaces,attachInk,drawingStage,example,type Trace,type ConstructionPlan} from '../src/construction'
import {makeTools} from '../src/agent/tools'
import {DesignStore} from '../src/agent/store'

const base:ConstructionPlan={
  camera:{projection:'orthographic',azimuth:0,elevation:0,span:4,target:[0,0,0]},
  items:[{type:'solid',id:'tile',shape:'box'}],layers:['ink']
}
const trace:Trace={mesh:'tile-box',id:'cut',width:1.7,load:[0,.84,.49,0],points:[[-.36,.18],[0,0],[.31,-.05]]}
const output=(p:ConstructionPlan)=>compileToSvg(constructDrawing(p).document).svg
const drawn=(p:ConstructionPlan)=>prepareDrawing(p).board.marks.find(m=>m.id==='inlay-cut')!.space!
const turned=(p:ConstructionPlan,azimuth:number)=>({...p,camera:{...p.camera,azimuth}})
describe('Construction | strokes on a form',()=>{
  it('returns the frontmost surface and the surfaces behind it at a page point',()=>{
     const p:ConstructionPlan={...base,items:[...base.items,{type:'solid',id:'button',shape:'sphere',at:[0,0,1.2],size:[.3,.3,.3]}]}
     expect(inkSurfaces(p,[0,0]).map(x=>x.item)).toEqual(['button','tile'])
     expect(inkSurfaces(p,[0,0],'tile')[0]).toMatchObject({mesh:'tile-box',min:[-.5,-.5],max:[.5,.5],index:0,vertices:8,faces:12})
     expect(inkSurfaces(p,[.9,.9])).toEqual([])
     expect(planSchema('trace')).toHaveProperty('properties.mesh')
  })
  it('moves with a surface and disappears behind it',()=>{
    const p=attachInk(base,[trace])
    expect(p.details[0]!.knots.length).toBeGreaterThan(3)
    expect(base.details).toBeUndefined()
    const path=drawn(p)
    expect(path[0]!.p[0]).toBeCloseTo(-.36,6)
    expect(path.at(-1)!.p[1]).toBeCloseTo(-.05,6)
    expect(drawn(turned(p,42))[0]!.p[0]).toBeLessThan(-.5)
    expect(output(turned(p,42))).toContain('inlay-cut')
    expect(output(turned(p,180))).not.toContain('inlay-cut')
    const reopened=compileToSvg(xmlToDocument(studySource(p).xml))
    expect(reopened.svg).toContain('inlay-cut')
  })
  it('converts screen weights back to perspective on a receding form',()=>{
    const p:ConstructionPlan={...base,camera:{projection:'perspective',distance:4.7,fov:53,azimuth:48,elevation:13}}
    const q=attachInk(p,[{...trace,points:[[-.29,-.014],[.32,.063]],curve:false}])
    const v=drawn(q)
    expect(v[0]!.p[0]).toBeCloseTo(-.29,6)
    expect(v.at(-1)!.p[0]).toBeCloseTo(.32,6)
    expect(v.at(-1)!.p[1]).toBeCloseTo(.063,6)
    expect(v.length).toBeGreaterThan(2)
    for(const {p:[x,y]} of v)expect(y).toBeCloseTo(-.014+(x+.29)*.077/.61,6)
  })
  it('rejects detached marks, invalid loads and duplicate ids and warns on a changed surface',()=>{
    expect(()=>attachInk(base,[{...trace,index:1}])).toThrow(/No surface/)
    expect(()=>attachInk(base,[{...trace,points:[[0,0],[.51,.12]]}])).toThrow(/leaves/)
    expect(()=>attachInk(base,[{...trace,load:[0,0]}])).toThrow()
    expect(()=>attachInk(base,[trace,trace])).toThrow(/unique/)
    const p=attachInk(base,[trace])
    expect(prepareDrawing({...p,items:[{type:'solid',id:'other',shape:'box'}]}).board.report.warnings.join()).toContain('Missing host')
    p.details[0]!.faces++
    expect(prepareDrawing(p).board.report.warnings.join()).toContain('resolution changed')
    expect(()=>attachInk({...base,camera:{projection:'curvilinear'}},[trace])).toThrow(/rectilinear/)
  })
  it('keeps a reserve for the finish alone and reports the corresponding exercise',()=>{
    const p=attachInk(base,[{...trace,tone:'paper',finishOnly:true}])
    expect(output(drawingStage(p,'contour'))).not.toContain('inlay-cut')
    expect(output(drawingStage(p,'finish'))).toContain('inlay-cut')
    expect(constructDrawing(drawingStage(p,'finish')).report.evidence.map(s=>s.method)).toContain('reduction-proof')
    const study=constructDrawing(drawingStage(example('face').plan,'face-map'))
    expect(study.report.evidence.map(s=>s.method)).toContain('eye-units')
  })
  it('can inspect a mesh and prepare a bound stroke with the local tool',async()=>{
    const tool=makeTools(new DesignStore(),{vision:true,mode:'illustration'}).find(t=>t.name==='drawing_method')!
    const hit=await tool.execute('mesh',{action:'surfaces',query:'face',at:[0,0]},undefined,undefined,{} as never)
    expect(JSON.stringify(hit.content)).toContain('mesh')
    const reply=await tool.execute('mark',{action:'prepare',elementId:'trace',plan:JSON.stringify(base),trace:JSON.stringify(trace)},undefined,undefined,{} as never)
    expect(JSON.stringify(reply.content)).toContain('knots')
  })
})

