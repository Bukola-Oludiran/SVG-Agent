import {it,expect} from 'vitest'
import {deckLine,pitch,spans,train,bolts} from '../examples/life/umbra/viaduct.mts'

it('folds three pairs on each bank at full length without detaching the ends',()=>{
  for(let t=1351;t<=1488;t++){
    const parts=spans(t)
    expect(parts).toHaveLength(6)
    parts.forEach(checkReach)
    for(let i=2;i<6;i++)expect(parts[i]!.start).toEqual(parts[i-2]!.end)
    expect(parts[4]!.end[0]).toBeLessThanOrEqual(parts[5]!.end[0])
  }
})

function checkReach({start,end}:ReturnType<typeof spans>[number]){
  expect(Math.hypot(start[0]-end[0],start[1]-end[1])).toBeCloseTo(pitch,8)
  expect(end[1]).toBeLessThanOrEqual(deckLine)
}

it('leaves a clear gap, fastens in order, and holds the train until the span closes',()=>{
  const gap=spans(150)
  expect(gap[5]!.end[0]-gap[4]!.end[0]).toBeGreaterThan(5*pitch)
  expect(spans(1470).map(p=>p.angle)).toEqual([0,0,0,0,0,0])
  expect(spans(1470)[4]!.end).toEqual([0,deckLine])
  for(const [i,t] of bolts.entries())expect(spans(t).filter(b=>b.fastened)).toHaveLength(i+1)
  for(let t=49;t<=1488;t++)expect(train(t)-4.618).toBeGreaterThan(3*pitch)
  expect(train(302)).toBe(train(1488))
  expect(train(1704)).toBeLessThan(-3*pitch)
})
import {preview} from '../examples/life/umbra/river.mts'
import {raster,validate} from '../examples/life/return/drawing.mts'

it('keeps the 1579 rail lights inside the paintable area at preview scale',()=>{
  const frame=preview(1579)
  const svg=frame.image(['Crystal'])
  validate(svg)
  const centers=Array.from(svg.matchAll(/<circle cx="([-0-9.]+)"/g),a=>Number(a[1]))
  expect(centers.some(x=>x< -212||x>2132)).toBe(false)
  expect(raster(svg,731).width).toBe(731)
})
it('leaves offscreen ribs out of the near plane when tracking the approaching train',()=>{
  for(let t=49;t<=52;t++){
    const q=preview(t)
    expect(q.layers.Middle.length).toBe(0)
    const {pixels}=raster(q.image(),640)
    expect(pixels[0]).toBeLessThan(46)
  }
})
