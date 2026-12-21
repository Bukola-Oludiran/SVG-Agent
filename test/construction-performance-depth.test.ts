import {describe,it,expect} from 'vitest'
import {advancingPose,depthSubjects} from '../src/construction/advance'
import {directDepth,lensOnly} from '../src/construction/depth-space'
import {chooseLens,lensCandidates,ordinaryLens} from '../src/construction/near'
import {figureEnvelope,aimCamera,fitLens} from '../src/construction/apparent'
import {sides,figureItem,figurePose} from '../src/construction/pose'
import {camera,dist,add,rotate,sample,Y} from '../src/construction/space'
import {oruBody} from '../examples/construction/figure/poses'
const body=()=>figureItem.parse({...oruBody(),face:{...oruBody().face,hair:'coils'},garment:'unitard',shoes:{},physique:{template:'female'}})
describe('Drawing lessons | Extreme foreshortening',()=>{
 it('keeps the same model and resolves depth with an off-axis pinhole lens',()=>{
    for(const focus of depthSubjects)for(const lead of sides){
       const actor=advancingPose(body(),{focus,lead}),copy=structuredClone(actor)
       const {best,considered}=chooseLens(actor,{focus,lead})
       const view=camera(best.view)
       const normal=chooseLens(actor,{focus,lead},ordinaryLens).best
       expect(normal.id).toBe('normal')
       expect(best.gain).toBeGreaterThan(normal.gain)
       expect(considered).toBeGreaterThan(20)
       expect(view.view.projection).toBe('perspective')
       expect(best.short).toBeLessThan(.61)
       expect(best.near).toBeGreaterThan(0)
       expect(actor).toEqual(copy)
       expect(figurePose(actor).joints).toEqual(figurePose(copy).joints)
       expect(chooseLens(actor,{lead,focus,force:0}).best.id).toBe(normal.id)
       const e=figureEnvelope(actor)
       for(const q of e.points){
          const image=view.plot(q.at)
          expect(Math.max(...image.map(Math.abs))).toBeLessThan(.92)
          expect(dist(q.at,view.atDepth(image,view.depth(q.at)))).toBeLessThan(1e-8)
       }
    }
 })
 it('repeats the first depth pass without the opening rule and keeps options distinct',()=>{
    for(const focus of depthSubjects){
       const f=advancingPose(body(),{focus})
       const first=chooseLens(f,{focus}).best
       const plain=directDepth(f,{focus},lensOnly)
       expect(plain.best.id).toBe(first.id)
       const {best,alternatives}=directDepth(f,{focus})
       expect(best.near).toBeGreaterThan(0)
       expect(best.gain).toBeGreaterThan(1.3)
       expect(new Set([best,...alternatives].map(v=>v.id)).size).toBe(1+alternatives.length)
       expect(directDepth(f,{focus,force:0}).best.id).toBe('normal')
    }
 })
 it('accounts for the actual projected rim at the side of the viewing cone',()=>{
    const c=aimCamera([0,0,4],[0,0,0])
    const balls=[{at:[2,1,1] as [number,number,number],r:.82,region:'form'}]
    const view=fitLens(c,balls,.12)!.cam
    const points=sample(80,t=>add(balls[0]!.at,rotate(Y,[0,360*t,49]),.82))
    expect(Math.max(...points.flatMap(v=>view.plot(v).map(Math.abs)))).toBeLessThanOrEqual(.880001)
    expect(fitLens(c,[{at:[0,0,3.7],r:.37,region:'form'}])).toBeUndefined()
 })
 it('respects the side request and follows translation and uniform scale',()=>{
    const s=advancingPose(body(),{focus:'palm'})
    const o={focus:'palm',side:'outside'} as const
    const q=lensCandidates(s,o)
    expect(q.rows.every(r=>!r.id.includes('h-'))).toBe(true)
    const a=chooseLens(s,o).best
    const b=chooseLens({...s,scale:1.4,at:[3,-.4,7]},o).best
    expect(a.id).toBe(b.id)
    expect(a.view.fov).toBeCloseTo(b.view.fov,8)
    expect(a.gain).toBeCloseTo(b.gain,8)
    expect(b.near/a.near).toBeCloseTo(1.4,7)
    expect(()=>advancingPose(s,{focus:'palm',force:2})).toThrow()
 })
})
