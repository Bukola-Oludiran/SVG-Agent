import {it,expect} from 'vitest'
import {sequence,exposure} from '../examples/life/below/score.mts'

it('moves one answer through two cuts and leaves the question and train on film time',()=>{
  const late={answerDelay:6}
  expect(sequence({}).cues).toMatchObject({question:581,answer:731,tap:790,second:815,reply:852})
  expect(sequence(late).cues).toMatchObject({question:581,answer:737,tap:796,second:821,reply:858})
  for(const [t,part] of [[760,'listen'],[796,'knock'],[858,'ripple']]as const){
    expect(exposure(t,late)).toMatchObject({part,t,action:t-6})
    expect(exposure(t,{})).toMatchObject({part,t,action:t})
  }
})

import {schedule} from '../src/film/sequence'

it('resolves linked cues by name and reports a cycle, missing cue or protected boundary',()=>{
  const marks={echo:{after:'tap',offset:3},tap:{after:'hand',offset:2},hand:{at:10},floor:{at:18}}
  const edit={id:'hand',delay:2,end:17}
  expect(schedule(marks,edit)).toEqual({hand:12,tap:14,echo:17,floor:18})
  expect(()=>schedule(marks,{...edit,delay:3})).toThrow(/boundary/)
  expect(()=>schedule({...marks,hand:{after:'echo',offset:1}},edit)).toThrow(/cycle/)
  expect(()=>schedule({...marks,echo:{after:'lost',offset:1}},edit)).toThrow(/lost/)
  expect(()=>schedule(marks,{...edit,id:'other'})).toThrow(/other/)
})

import {direction} from '../examples/life/below/score.mts'

it('protects both cut handles and revises only levels that follow the answer, in either direction',()=>{
  const next=direction({},6)
  expect(next.shots.map(s=>[s.shot,s.first,s.last])).toEqual([
    ['listen',732,780],['knock',781,832],['ripple',833,889]])
  expect(next.shots[0]!.keys).toEqual(['Front'])
  expect(next.shots[1]!.keys).toEqual(['Front','Crystal'])
  expect(next.shots[2]!.keys).toEqual(['Shadows','Crystal'])
  expect(next.cues.map(c=>c.key)).toEqual(['answer','tap','second','reply','settle'])
  expect(direction({answerDelay:6},0).shots.map(s=>s.last)).toEqual([780,832,889])
  expect(direction({},12).shots.at(-1)?.last).toBe(895)
  for(const t of [730,731,896,897])expect(exposure(t,{answerDelay:12}).action).toBe(exposure(t,{}).action)
  expect(()=>direction({},0)).toThrow(/unchanged/)
  for(const delay of [-1,.5,13])expect(()=>direction({},delay)).toThrow()
  for(const t of [0,.5,1801])expect(()=>exposure(t,{})).toThrow(/frame/)
})
