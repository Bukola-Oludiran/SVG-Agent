import {it,expect} from 'vitest'
import {type V} from '../src/construction/space'
import {carryStroke} from '../src/construction/life/moving-ink'

const line:V[]=[[0,0,0],[.13,0,0],[1,0,0]]
const pen={width:4,load:[0,1,0]}
const front={project:(p:V)=>p,step:.01,visible:()=>true}

it('keeps full pressure at a cover instead of tapering twice',()=>{
  const open=carryStroke(line,pen,front)
  const split=carryStroke(line,pen,{...front,visible:([x])=>x<=.25||x>=.625})
  expect(split).toHaveLength(2)
  expect(split[0]!.at(-1)!.width).toBeCloseTo(2,4)
  expect(split[1]![0]!.width).toBeCloseTo(3,4)
  expect(carryStroke(line,pen,{...front,visible:()=>false})).toEqual([])
  expect(carryStroke(line,pen,front)).toEqual(open)
})

it('uses the original path length on a foreshortened turn and skips degenerate strokes',()=>{
  const side:V[]=[[0,0,0],[.3,0,.4],[.8,0,.4]]
  const runs=carryStroke(side,pen,front)
  expect(runs[0]!.find(s=>s.point[0]===.3)!.width).toBeCloseTo(4)
  expect(carryStroke([side[0]!,side[0]!],pen,front)).toEqual([])
})

it('rejects an invalid nib or sampling interval before drawing',()=>{
  expect(()=>carryStroke(line,{width:2,load:[]},front)).toThrow(/pressure/)
  expect(()=>carryStroke(line,pen,{...front,step:-1})).toThrow(/step/)
})
