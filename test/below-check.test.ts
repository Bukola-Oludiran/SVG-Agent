import {expect,it} from 'vitest'
import {audit} from '../examples/life/below/check.mts'

it('tracks contacts through both cuts, and certifies movement between consecutive samples',()=>{
  const spans=[[235,236],[475,476],[780,781],[794,797],[820,822],[832,833]]
  const results=spans.map(([from,to])=>audit(from!,to!,{answerDelay:6}))
  for(const r of results)expect(r.errors).toEqual([])
  expect(results.reduce((count,r)=>count+r.contacts,0)).toBe(2)
  expect(results.every(r=>r.pairs>0)).toBe(true)
  expect(results.every(r=>r.slip<1e-6)).toBe(true)
},180000)
