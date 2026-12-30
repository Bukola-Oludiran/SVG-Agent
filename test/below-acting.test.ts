import {expect,it} from 'vitest'
import {dist} from '../src/construction/space'
import {stroke,port} from '../examples/life/below/answer.mts'
import {exposure} from '../examples/life/below/score.mts'

function impacts(answerDelay:number){
  const hits=[]
  for(let t=640;t<897;t++){
    const page=exposure(t,{answerDelay})
    const {gap,tip}=stroke(page.action)
    expect(gap).toBeGreaterThan(-1e-9)
    if(gap>1e-8)continue
    expect(dist(tip,port.center)).toBeLessThan(1e-7)
    hits.push(t)
  }
  return hits
}

it('strikes one spot on the glass twice, then clears the glass, for either take',()=>{
  for(const delay of [0,6,12])expect(impacts(delay)).toEqual([790+delay,815+delay])
})

import {listen} from '../examples/life/below/ama.mts'
import {grip} from '../examples/life/below/contact.mts'

it('holds the bow on three pads and detects an early strike or a slipped key',()=>{
  const f=listen(exposure(796,{answerDelay:6}))
  const check=grip(f)
  expect(check.errors).toEqual([])
  expect(check.contacts.map(c=>c.part).sort()).toEqual(['index','middle','thumb'])
  expect(check.contacts.every(c=>c.slip<1e-7)).toBe(true)
  const changed={...f,key:stroke(789).key}
  expect(grip(changed).errors.join(' ')).toMatch(/slip|registration/)
  expect(grip({...f,action:789}).errors).toContain('early contact')
})

it('clears the pin on the downward look and the glass through both strokes',()=>{
  for(const t of [684,714,774,789,790,799,811,815,823]){
    const result=grip(listen(exposure(t,{})))
    expect(result.errors,String(t)).toEqual([])
    expect(result.skin,String(t)).toBeGreaterThan(.07)
    expect(result.metal,String(t)).toBeCloseTo(result.gap,6)
  }
},120000)

import {deck} from '../examples/life/below/oru.mts'
import {inspect} from '../examples/life/lantern/check.mts'
import {canopy} from '../examples/life/below/oru.mts'

it('shades the lamp with Oru’s other hand while all six supporting pads stay planted',()=>{
  for(const t of [393,427,459,481,507]){
    const f=deck(t)
    const observed=inspect(f,undefined,{firstTouch:1,partner:false,cameras:[f.camera]})
    expect(observed.errors,String(t)).toEqual([])
    expect(observed.hand.received.length).toBe(6)
    if(t===481)expect(canopy(f)).toBeGreaterThan(.83)
    if(t===393)expect(canopy(f)).toBeLessThan(.17)
  }
},120000)
