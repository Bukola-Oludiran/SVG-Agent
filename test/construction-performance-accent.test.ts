import {describe,it,expect} from 'vitest'
import {accentFace,accents,refineCharacter} from '../src/construction/accent'
import {performFace,emotions} from '../src/construction/acting'
import {underJaw} from '../src/construction/under-jaw'
import {headSurface} from '../src/construction/head'
import {player} from '../examples/construction/performance/players.mts'
import {figureItem} from '../src/construction/pose'
describe('Drawing lessons | Permanent and temporary features',()=>{
 it('keeps the acting channels separate from the jaw, brow and lower lid design',()=>{
   const a=player('miro'),b=player('sena')
   const base={items:[a,b]},copy=structuredClone(base)
   for(const emotion of emotions)for(const accent of accents){
     const both=performFace(refineCharacter(base,{accent},a.id),{emotion},a.id)
     const g=figureItem.parse(both.items[0])
     expect(g.face).toEqual(figureItem.parse(refineCharacter(performFace(base,{emotion},a.id),{accent},a.id).items[0]).face)
     expect(both.items[1]).toBe(b)
     expect(g.face.planes?.widths?.temple).toBe(a.face.planes?.widths?.temple)
     expect(g.face.planes?.widths?.cheek).toBe(a.face.planes?.widths?.cheek)
     expect(g.face.eye).toBe(a.face.eye)
     expect(g.face.gaze).toEqual(a.face.gaze)
   }
   expect(base).toEqual(copy)
   expect(()=>refineCharacter(base,{accent:'mature'})).toThrow(/single/)
   expect(()=>accentFace({},{accent:'angular'})).toThrow(/planes/)
 })
 it('tapers the tissue onto the moving jaw and leaves the nose and chin profile alone',()=>{
    const one=accentFace({planes:{},mouth:.98},{accent:'mature'})
    const p=headSurface(one).planes!
    const pad=one.planes!.character!.underChin
    for(const t of [0,.15,.237,.5,.877]){
       for(const y of [-.5,-.448,-.35,-.11]){
         const q=p.cranium(t,p.yAt(y)),u=underJaw(q,t,y,pad)
         if(t===.5&&y===-.448)expect(q[1]-u[1]).toBeGreaterThan(.041)
         else expect(q).toEqual(u)
       }
    }
 })
})

