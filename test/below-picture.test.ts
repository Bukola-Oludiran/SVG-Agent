import {expect,it} from 'vitest'
import {levels} from '../examples/life/lantern/stage.mts'
import {distance2} from '../src/construction/space'
import {portrait} from '../examples/life/below/portrait.mts'
import {validate} from '../examples/life/return/drawing.mts'

it('uses one projection for hand and glass and a separate clock for the scenery',()=>{
  for(const t of [755,796]){
    const late=portrait(t,'color',6)
    const first=portrait(t,'color',0)
    expect(late.drawing.cast[0]!.density).toBeGreaterThan(700)
    expect(late.drawing.cast[0]!.triangles).toBeGreaterThan(15000)
    validate(late.drawing.image())
    const changed=levels.filter(k=>first.drawing.layers[k]!==late.drawing.layers[k])
    expect(changed).toEqual(t===755?['Front']:['Front','Crystal'])
    if(t!==796)continue
    expect(distance2(late.spot,late.tip)).toBeLessThan(.01)
    expect(distance2(first.spot,first.tip)).toBeGreaterThan(70)
  }
},120000)

import {preview as below} from '../examples/life/below/porthole.mts'

it('keeps the first two taps and the setting on film time when the answer moves',()=>{
  for(const t of [581,606,833,852,858,889,890,897,927]){
    const a=below(t,'color',0),b=below(t,'color',6)
    validate(b.image())
    const moved=levels.filter(k=>a.layers[k]!==b.layers[k])
    const affected=t>=833&&t<=889
    expect(moved.includes('Shadows'),String(t)).toBe(affected)
    expect(moved.filter(x=>!['Shadows','Crystal'].includes(x))).toEqual([])
    expect(moved.includes('Crystal')).toBe(t>=833&&t<=889)
  }
})

import {cover} from '../examples/life/below/balcony.mts'

it('keeps foreground glove pixels in front of the lamp as its light falls',()=>{
  const start=cover(393),shade=cover(478)
  expect(start.strength).toBeGreaterThan(.75)
  expect(shade.strength).toBeLessThan(.17)
  expect(shade.covered).toBeGreaterThan(500)
  expect(shade.covered).toBeGreaterThan(start.covered)
  validate(shade.drawing.image())
},120000)

import {drawing,art} from '../examples/life/below/drawing.mts'
import {shots} from '../examples/life/below/score.mts'

it('prints every cut on the glass camera and keeps camera time out of the performance edit',()=>{
  for(const {part,first} of shots){
    const pic=drawing(first,{})
    expect(pic.part).toBe(part)
    const {record}=pic.render(320,0,()=>{throw Error('Only the full picture was requested')})
    expect(record.view).toBe('glass')
    expect(record.action).toBe(first)
    expect(Object.keys(record.layers)).toEqual(levels)
    expect(record.take.answerDelay).toBe(0)
    expect('cues' in record).toBe(false)
  }
  const a=drawing(857,{}),b=drawing(857,{answerDelay:6})
  expect(a.shared).toBe(b.shared)
  expect(a.world).not.toBe(b.world)
  expect(a.layers.Shadows===b.layers.Shadows).toBe(false)
  expect(()=>art(1783,{},'flat')).toThrow(/actor/)
},170000)
