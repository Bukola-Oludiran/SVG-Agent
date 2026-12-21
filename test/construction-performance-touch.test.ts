import {describe,it,expect} from 'vitest'
import {noTouch,touchLoad,touchSchema} from '../src/construction/touch'
import {penRole,weighMark,priorWeight} from '../src/construction/line-weight'
import {camera,type P} from '../src/construction/space'
import {type Mark} from '../src/construction/board'
import {example,finishDrawing,weightPolicy,touchPolicy,fineTouch,performanceSpec,sceneSpec} from '../src/construction'
import {planSchema} from '../src/construction/source'

const lens=camera({projection:'orthographic',span:3})
const paper:P[]=[[-.41,.34],[.4,.34],[.4,.08],[-.41,.08],[-.41,.34]]
const seam:Mark={id:'band',owner:'a',pen:'crease',page:paper,layer:'ink',weight:.95,bias:0}
const paint=(m:Mark=seam,rule?:typeof touchPolicy)=>weighMark('band',m,[paper],weightPolicy,lens,1,'#222222',rule)
describe('Line weight on a turning form',()=>{
 it('never treats a drawn expression or a solid as a seam',()=>{
   for(const m of [{...seam,load:[.1,.7,.3]},{...seam,fill:'#123455'},{...seam,layer:'forms' as const}]){
     expect(penRole(m)).toBe('keep')
     expect(paint(m,touchPolicy)).toBeUndefined()
   }
 })
 it('keeps the first brush available and matches both ends of a closed loop',()=>{
   expect(paint(seam,noTouch)).toEqual(paint(seam))
   expect(paint(seam,touchPolicy)).not.toEqual(paint(seam))
   for(const flat of [-1,-.25,0,.56,1]){
     for(const loop of touchSchema.shape.loop.options){
       const load=(t:number)=>touchLoad({...touchPolicy,loop},false,true,t,flat,.96,1)
       expect(load(0)).toBeCloseTo(load(1),12)
       for(const x of [0,.19,.33,.49,.73,.863,.98])expect(load(x)).toBeGreaterThan(0)
     }
   }
 })
 it('can lighten internal marks and preserve the pressure at a contact',()=>{
   expect(paint(seam,fineTouch)).not.toEqual(paint(seam,touchPolicy))
   const contact:Mark={...seam,pen:'rim'}
   expect(paint(contact,fineTouch)).toEqual(paint(contact,touchPolicy))
 })
 it('bakes settings into each new plan without mutating the policy',()=>{
    const p=example('oru-worry').plan
    const a=finishDrawing(p)
    expect(a.spot?.touch).toEqual(touchPolicy)
    a.spot!.touch!.edge='oval'
    expect(finishDrawing(p).spot?.touch?.edge).toBe('flat')
    expect(finishDrawing(p,{touch:'light'}).spot?.touch).toEqual(fineTouch)
    expect(finishDrawing(p,{touch:'off'}).spot?.touch).toBeUndefined()
    expect(finishDrawing(p,{weights:priorWeight}).spot?.touch).toBeUndefined()
    expect(example('sixth-bell').plan.spot?.touch).toEqual(touchPolicy)
    expect(()=>performanceSpec.parse({finish:{touch:{...touchPolicy,loop:'guess'}}})).toThrow()
 })
 it('keeps camera constraints in the serialized performance schema',()=>{
    expect(planSchema('performance')).toMatchObject({properties:{scene:{properties:{
      lead:expect.any(Object),interaction:expect.any(Object),partner:expect.any(Object)}}}})
    expect(sceneSpec.parse({partner:'pip'}).interaction).toBe('open')
    expect(()=>performanceSpec.parse({scene:{actor:'ama',partner:'pip'}})).toThrow()
 })
})
