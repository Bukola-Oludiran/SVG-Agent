import {it,expect} from 'vitest'
import {together} from '../examples/life/farewell/outlook.mts'
import {preview,pair} from '../examples/life/umbra/ends.mts'
import {levels} from '../examples/life/lantern/stage.mts'
import {validate} from '../examples/life/return/drawing.mts'
import {digest} from '../src/film/storage/model.ts'

it('starts on all twelve levels of the last drawing in Two Lights for Goodbye',()=>{
  const last=together(1800),first=preview(1),next=preview(2)
  for(const plane of levels)expect(digest(last.image([plane]))).toBe(digest(first.image([plane])))
  expect(digest(last.image())).toBe(digest(first.image()))
  expect(digest(next.image())).not.toBe(digest(first.image()))
})

it('gives the shadow the same wing stroke and keeps it on a separate level',()=>{
  for(let t=1705;t<=1800;t++){
    const {bird,echo}=pair(t)
    expect(bird.wing).toBe(echo.wing)
    expect(echo.size).toBeGreaterThan(bird.size)
  }
  const film=preview(1800)
  validate(film.image())
  expect(film.layers.Shadows.includes('hourbird')).toBe(true)
  expect(film.layers.Flight.includes('hourbird')).toBe(true)
})
