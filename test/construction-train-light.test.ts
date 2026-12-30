import {it,expect} from 'vitest'
import {inspect,stage,interval} from '../examples/life/lantern/check.mts'
import {passengers} from '../examples/life/umbra/deck.mts'

function check(t:number){
  const f=passengers(t)
  return inspect(f,stage,{firstTouch:1,partner:true,cameras:[f.camera]})
}

it('keeps the six contacts on Oru’s lantern while the train brakes and Ama leans in',()=>{
  const a=check(202),b=check(203)
  expect(a.errors).toEqual([])
  expect(b.errors).toEqual([])
  expect(a.hand.received).toHaveLength(6)
  expect(interval(a,b).errors).toEqual([])
})

import {preview} from '../examples/life/umbra/promenade.mts'
import {power} from '../examples/life/umbra/load.mts'
import {validate} from '../examples/life/return/drawing.mts'

it('separates two short flashes from one sustained light and keeps the glass empty',()=>{
  expect([390,410,434].map(power)).toEqual([1,0,1])
  for(const t of [1008,1090,1283])expect(power(t)).toBe(1)
  const glass=preview(390).image(['Crystal'])
  validate(glass)
  expect(glass).not.toMatch(/the passenger/)
})

it('lets Ama clearly ask for one light before Oru raises it',()=>{
  const {ama,camera}=passengers(955)
  const screen=ama.actor.left.seat.hand.digits.map(d=>{
    const end=d.joints.at(-1)!
    return camera.screen(ama.place.world(end))[1]
  })
  const [thumb,index,...fingers]=screen
  expect(index!+42).toBeLessThan(Math.min(thumb!,...fingers))
})

import {audit} from '../examples/life/umbra/check.mts'

it('sweeps only adjacent exposures and keeps physical contacts separate from a cut',()=>{
  const pair=audit(263,265,{})
  expect(pair.errors).toEqual([])
  expect(pair.counts).toMatchObject({poses:2,adjacent:1,contacts:12,exteriors:1})
  expect(()=>audit(700,699,{})).toThrow(/after/)
})

it('counts an actual visor overlap as cover, separate from a physical hit',()=>{
  const sample=audit(622,623,{})
  expect(sample.errors).toEqual([])
  expect(sample.counts).toMatchObject({poses:2,adjacent:1,behindVisor:2,contacts:0})
})
