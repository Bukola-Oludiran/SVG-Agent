import {describe,it,expect} from 'vitest'
import {studyHead,studyBuild,headShapes,bodyShapes,castMember} from '../src/construction/cast'
import {headSurface} from '../src/construction/head'
import {faceBeat} from '../src/construction/acting'
import {orbitModel,browPath} from '../src/construction/orbital'
import {figurePose,figureItem} from '../src/construction/pose'
import {torsoModel} from '../src/construction/torso'
import {dist} from '../src/construction/space'
import {oruBody} from '../examples/construction/figure/poses'
describe('Drawing lessons | Character structures',()=>{
 it('keeps the brow inside the silhouette and the jaw sections on their moving stations',()=>{
   for(const shape of headShapes){
     const face=studyHead({planes:{},expressive:.762},shape)
     const h=headSurface(face).planes!
     for(const emotion of ['question','anger','alarm','smile'] as const){
       const f={...face,...faceBeat({emotion})}
       const skull=headSurface(f),d=skull.planes!
       for(const level of [.316,.16,.012,-.11,-.225,-.32,-.43]){
          expect(d.width(d.yAt(level))).toBeCloseTo(h.width(h.yAt(level)),9)
       }
       for(const dir of [-1,1]){
          const q=orbitModel(f,skull.globes!,dir),b=browPath(skull,f,q,dir)
          for(let i=0;i<=24;i++){
            const [x,y,z]=b(i/24,0)
            expect(Math.abs(x)).toBeLessThan(d.width(y))
            expect(Number.isFinite(z)).toBe(true)
          }
       }
     }
   }
 })
 it('combines all sixteen body and head pairs with each anatomy template',()=>{
    const input={items:[oruBody()]}
    const before=structuredClone(input)
    for(const shape of headShapes)for(const frame of bodyShapes)for(const template of ['male','female','neutral'] as const){
       const result=castMember(input,{shape,frame,template})
       const one=figureItem.parse(result.items[0])
       expect(one.face.freckles).toBe(true)
       expect(one.physique?.template).toEqual(template)
       expect(studyBuild(one,frame,0)).toEqual(one)
       const pose=figurePose(one),t=torsoModel(pose)
       for(const level of [.048,.316,.73]){
          const r=dist(t.at(level,.25),t.at(level,.75))
          expect(r).toBeGreaterThan(.55)
          expect(r).toBeLessThan(3.25)
       }
    }
    expect(input).toEqual(before)
    expect(castMember(input,{shape:'square',strength:0})).toEqual(input)
    expect(()=>castMember({items:[{type:'head',id:'actor',planes:{}}]},{frame:'broad'})).toThrow(/head/)
    expect(()=>castMember(input,{})).toThrow(/Specify/)
 })
})

