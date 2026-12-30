import {it,expect} from 'vitest'
import {revolution} from '../examples/life/station/turn.mts'
import {tracking} from '../src/construction/travel/course'
import {printPlayer,type PrintOptions} from '../examples/life/station/print.mts'

function portrait(options:PrintOptions){
  const {p}=revolution(1)
  const cam=tracking([0,5.1,0],37,4,24,8)
  return printPlayer(p,cam,{density:320,pivot:p.eye,...options}).art
}

it('uses the new pressure for the face and glove only when requested',()=>{
  const still=portrait({pass:'lines'})
  const moving=portrait({pass:'lines',motion:{}})
  expect(moving===still).toBe(false)
  expect(moving).toContain('data-part="moving-pressure"')
  expect(moving).toContain('data-part="moving-creases"')
  expect(portrait({pass:'lines'})).toEqual(still)
})

it('relights the same face without changing its cheek, nose, lines or flat color',()=>{
  const candle={colour:'#ffc66d',distance:2.7,amount:.8}
  const a:PrintOptions={motion:{light:{...candle,source:[-.91,7.52,1]}}}
  const b:PrintOptions={motion:{light:{...candle,source:[1.1,7.68,1]}}}
  const left=portrait(a),right=portrait(b)
  expect(left===right).toBe(false)
  const withoutLight=(art:string)=>art.replace(/<g data-part="lamp-light">.*?<\/g>/,'')
  expect(withoutLight(left)===withoutLight(right)).toBe(true)
  for(const pass of ['lines','flat'] as const){
    expect(portrait({...a,pass})===portrait({...b,pass})).toBe(true)
  }
})
