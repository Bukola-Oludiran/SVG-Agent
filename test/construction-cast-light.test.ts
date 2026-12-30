import {it,expect} from 'vitest'
import {unit} from '../src/construction/handoff/geometry'
import {shell} from '../src/construction/life/head-depth'
import {castLight} from '../src/construction/life/cast-light'

const brim=shell({
  xyz:[[-.4,-.2,1],[.4,-.2,1],[.4,.2,1],[-.4,.2,1]],
  faces:[0,1,2,0,2,3]
},'visor',unit,p=>p)

it('casts the wider shadow of a nearby visor and frees the cheek when the lamp moves',()=>{
  const centre=castLight([brim],[0,0,2],160)
  const side=castLight([brim],[1.4,0,2],160)
  expect(centre([0,0,0])).toBe(0)
  expect(centre([.7,0,0])).toBe(0)
  expect(centre([.9,0,0])).toBe(1)
  expect(centre([0,0,1.18])).toBe(1)
  expect(side([0,0,0])).toBe(1)
  expect(side([-1.4,0,0])).toBe(0)
})
