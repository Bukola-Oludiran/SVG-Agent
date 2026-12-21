import {describe,it,expect} from 'vitest'
import {example} from '../src/construction'
import {emotions,performFace,faceBeat} from '../src/construction/acting'
import {poseExpression} from '../src/construction/expression'
import {headItem,headSurface} from '../src/construction/head'
import {orbitModel,browPath} from '../src/construction/orbital'
import {dist} from '../src/construction/space'
import {oralModel} from '../src/construction/oral'
import {oruBody} from '../examples/construction/figure/poses'

describe('Drawing lessons | Facial acting',()=>{
 it('moves the margins over a rigid globe and keeps lip contact at both corners',()=>{
   const input=example('oru-head').plan
   const before=structuredClone(input),model=headItem.parse(input.items[0])
   const base=headSurface(model)
   for(const emotion of emotions)for(const lead of ['left','right'] as const)for(const strength of [0,.52,1]){
     const p=performFace(input,{emotion,strength,lead})
     const a=headItem.parse(p.items[0])
     expect(a.planes).toEqual(model.planes)
     expect(a.gaze).toEqual(model.gaze)
     expect(a.rotate).toEqual(model.rotate)
     const h=headSurface(a),m=oralModel(h.planes!,a)
     for(const t of [0,1])expect(dist(m.inside(t,1),m.inside(t,-1))).toBeLessThan(1e-7)
     for(const sign of [-1,1]){
       const q=orbitModel(a,h.globes!,sign)
       expect(q.c).toEqual(base.globes!.origin(sign))
       for(let i=0;i<=20;i++){
          const v=q.rim(i/20,true),w=q.rim(i/20,false)
          expect(dist(q.c,v)).toBeCloseTo(q.r,10)
          expect(dist(q.c,w)).toBeCloseTo(q.r,10)
          expect(v[1]+1e-12).toBeGreaterThanOrEqual(w[1])
       }
     }
   }
   expect(input).toEqual(before)
 })
 it('changes the direction of the brow and the leading side without mirroring the skull',()=>{
   const h=headItem.parse(example('oru-head').plan.items[0])
   const slope=(emo:'anger'|'worry'|'question',dir=1,lead:'left'|'right'='left')=>{
      const a={...h,...faceBeat({emotion:emo,lead})}
      const skull=headSurface(a),q=orbitModel(a,skull.globes!,dir)
      const p=browPath(skull,a,q,dir)
      return p(.703,0)[1]-p(.05,0)[1]
   }
   expect(slope('anger')).toBeGreaterThan(.04)
   expect(slope('worry')).toBeLessThan(-.015)
   expect(slope('question')).toBeCloseTo(slope('question',-1,'right'),8)
   expect(slope('question')).not.toBeCloseTo(slope('question',-1),3)
 })
 it('targets a figure, resets the new channels for a legacy preset and rejects invalid requests',()=>{
   const other={...oruBody(),id:'other'}
   const p={items:[oruBody(),other]}
   const spec={emotion:'alarm'} as const
   expect(()=>performFace(p,spec)).toThrow(/one/)
   const act=performFace(p,spec,'other')
   expect(act.items[0]).toBe(p.items[0])
   const reset=poseExpression(act,'wink','other').items[1]!
   if(reset.type!=='figure')throw Error()
   expect(reset.face?.acting).toBeUndefined()
   expect(()=>performFace({items:[{type:'head',id:'base'}]},spec)).toThrow(/planes/)
   expect(()=>faceBeat({...spec,strength:1.1})).toThrow()
 })
})

