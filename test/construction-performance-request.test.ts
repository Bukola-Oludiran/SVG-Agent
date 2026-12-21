import {describe,it,expect} from 'vitest'
import {example,performDrawing,constructionSchema,performanceSpec,editPlan,finishDrawing,
  type PerformanceRequest, type ConstructionPlan} from '../src/construction'
import {studySource,planSchema} from '../src/construction/source'
import {xmlToDocument} from '../src/ir/xml'
import {figureItem} from '../src/construction/pose'

const actor=(p:ConstructionPlan)=>figureItem.parse(p.items.find(q=>q.type==='figure'))
describe('Construction | six lessons in one plan',()=>{
  it('applies the design before posing and the depth camera after posing',()=>{
    const input=example('oru-ready').plan
    const prior=JSON.stringify(input)
    const request:PerformanceRequest={design:{shape:'square',frame:'compact'},outline:{shape:'pear'},
      accent:{accent:'angular',amount:.48},action:{beat:'bound',lead:'left'},
      depth:{focus:'palm',lead:'left',pose:'keep'},acting:{emotion:'alarm'},finish:{mode:'line'}}
    const {plan,report}=performDrawing(input,request)
    expect(report.operations).toEqual(['design','outline','accent','action','acting','depth','finish'])
    expect(report.view!.considered).toBeGreaterThan(5)
    expect(actor(plan).physique!.torso!.shape).toEqual('pear')
    expect(actor(plan).face.acting).toBeDefined()
    expect(plan.spot?.pass).toEqual('contour')
    expect(plan.camera?.projection).toBe('perspective')
    expect(constructionSchema.safeParse(plan).success).toBe(true)
    expect(JSON.stringify(input)).toBe(prior)
    const {page,xml}=studySource(plan)
    expect(xmlToDocument(xml).root.children).toEqual(page.root.children)
  })
  it('uses one depth camera and guards contact constraints',()=>{
    const input=example('oru-ready').plan
    const {report}=performDrawing(input,{depth:{focus:'sole',force:.88},finish:{mode:'both'}})
    expect(report.view!.gain).toBeGreaterThan(1)
    expect(report.operations).toEqual(['advance','depth','finish'])
    expect(()=>performDrawing({example:'ama-key'},{action:{beat:'sprint'}})).toThrow(/free figure/)
    expect(()=>performDrawing(input,{action:{beat:'point'},depth:{focus:'sole'}})).toThrow(/keep/)
    expect(()=>performDrawing(input,{scene:{partner:'pip'},depth:{focus:'sole'}})).toThrow(/camera/)
    expect(()=>performDrawing(input,{scene:{partner:'pip'},fit:true})).toThrow(/framing/)
    expect(()=>performDrawing(input,{actor:'absent',acting:{emotion:'anger'}})).toThrow(/actor/)
    expect(()=>performDrawing(input,{})).toThrow(/operation/)
  })
  it('keeps a shoulder study intact but replaces its old elevation for a whole new action',()=>{
    const base=example('raised-arm').plan
    const {plan}=performDrawing(base,{action:{beat:'sprint'},fit:false})
    expect(actor(plan).leftArm.raise).toBeUndefined()
    expect(actor(plan).rightArm.raise).toBeUndefined()
    expect(actor(base).rightArm.raise??actor(base).leftArm.raise).toBeDefined()
  })
  it('preserves the exact construction when changing line and tone settings',()=>{
    const q=example('ama-key').plan
    const {plan,report}=performDrawing(q,{finish:{mode:'line',weight:.76}})
    expect(plan.items).toEqual(q.items)
    expect(plan.camera).toEqual(q.camera)
    expect(plan.weight).toBe(.76)
    expect(report.view).toBeUndefined()
    expect(finishDrawing(plan).spot?.shadows?.mode).toBe('both')
  })
  it('only refits the station uniform panels that the artist left procedural',()=>{
    const base=example('ama').plan
    const bib=base.items.find(q=>q.id==='bib')
    if(bib?.type!=='patch')throw Error('No bib')
    const rails=structuredClone(bib.rails)
    rails[0]![1]![0]+=.02
    const hand=editPlan(base,{items:{bib:{rails},apron:{color:'#512cad'}}})
    const {report,plan}=performDrawing(hand,{action:{beat:'bound'},fit:false})
    const item=(p:ConstructionPlan,id:string)=>p.items.find(q=>q.id===id)
    expect(report.refit!.preserved).toContain('bib')
    expect(report.refit!.updates).toContain('apron')
    expect(item(plan,'bib')).toEqual(item(hand,'bib'))
    expect(item(plan,'apron')).not.toEqual(item(hand,'apron'))
    expect(item(plan,'apron')).toMatchObject({color:'#512cad'})
    expect(actor(plan).physique!.torso!.shape).toBe('pear')
    expect(report.checks.join(' ')).toContain('bib')
  })
  it('offers strict schemas, including the two independent sets of finishing controls',()=>{
    expect(planSchema('performance')).toMatchObject({additionalProperties:false,properties:{
      action:expect.any(Object),depth:expect.any(Object),acting:expect.any(Object),
      design:expect.any(Object),scene:expect.any(Object),finish:expect.any(Object)}})
    expect(planSchema('finish')).toMatchObject({additionalProperties:false,properties:{
      weights:expect.any(Object),recipe:expect.any(Object),floor:expect.any(Object)}})
    expect(performanceSpec.safeParse({action:{beat:'bound',force:2}}).success).toBe(false)
    expect(performanceSpec.safeParse({finish:{mode:'line',unknown:true}}).success).toBe(false)
  })
})
