import {it,expect} from 'vitest'
import {projection,linkage,registration,engraving,strikes} from '../examples/life/umbra/lock.mts'

it('enlarges the shadow from the lamp through Pip and lets the bill overshoot',()=>{
  for(let t=1033;t<=1278;t++){
    const {u,body,shade}=projection(t)
    expect(u).toBeGreaterThan(0)
    expect(u).toBeLessThan(1)
    expect(shade.size*u).toBeCloseTo(body.size,8)
    expect(shade.x*u).toBeCloseTo(body.x,8)
    expect(shade.y*u).toBeCloseTo(body.y,8)
  }
  expect(projection(1140).shade.size).toBeLessThan(engraving.size)
  expect(projection(1168).shade.size).toBeGreaterThan(engraving.size)
})

it('temporarily lifts one catch on the first silhouette and waits for a full match',()=>{
  for(const t of [320,390,434,445,518,739,824,1033,1179])expect(linkage(t)).toEqual([0,0,0,0,0,0])
  expect(linkage(781)).toEqual([1,0,0,0,0,0])
  expect(registration(1171)).toBeGreaterThan(50)
  expect(registration(1234)).toBeLessThan(1e-6)
  expect(linkage(1234)).toEqual([0,0,0,0,0,0])
  for(const [i,t] of strikes.entries()){
    expect(registration(t)).toBeLessThan(1e-6)
    expect(linkage(t).filter(x=>x===1)).toHaveLength(i+1)
  }
  expect(linkage(1350)).toEqual([1,1,1,1,1,1])
})
import {exposure} from '../examples/life/umbra/score.mts'
import {perform} from '../examples/life/umbra/performance.mts'
import {contactReport} from '../examples/life/umbra/check.mts'

it('keeps the actual lantern grip in the foreground as Pip flies through the light',()=>{
  const actor=perform(exposure(1099,{}))
  expect(actor.kind).toBe('deck')
  if(actor.kind!=='deck')throw Error('Missing lantern')
  const {lamp,camera}=actor.pose
  const [x,y]=camera.screen(lamp.center)
  expect(x).toBeGreaterThan(1488)
  expect(x).toBeLessThan(1840)
  expect(y).toBeGreaterThan(514)
  expect(y).toBeLessThan(758)
  expect(contactReport(actor).errors).toEqual([])
})
import {preview} from '../examples/life/umbra/beam.mts'

it('prints the cast silhouette on the opal in the side view under the same beam',()=>{
  const scene=preview(1092)
  expect(scene.layers.Middle.includes('data-part="engraving"')).toBe(true)
  expect(scene.layers.Middle.includes('data-part="cast"')).toBe(true)
  expect(scene.layers.Flight.includes('data-part="in-flight"')).toBe(true)
  expect(scene.layers.Crystal.includes('signal lantern')).toBe(true)
})
