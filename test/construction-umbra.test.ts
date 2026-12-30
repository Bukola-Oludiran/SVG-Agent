import {it,expect} from 'vitest'
import {exposure} from '../examples/life/umbra/score.mts'

it('keeps the entire pendulum arc in a single shot and rejects exposures outside the film',()=>{
  expect(exposure(528,{}).part).not.toBe('swing')
  expect(exposure(529,{}).part).toBe('swing')
  expect(exposure(738,{}).part).toBe('swing')
  expect(exposure(739,{}).part).not.toBe('swing')
  expect(exposure(1800,{}).part).toBe('shadow')
  for(const t of [0,.5,1801])expect(()=>exposure(t,{})).toThrow(/frame/i)
  expect(()=>exposure(1,{pass:'flat'} as never)).toThrow()
})

import {swing} from '../examples/life/umbra/swing.mts'
import {clearance} from '../examples/life/umbra/clearance.mts'

it('checks the physical lantern against the posed captain even when the camera cannot see it',()=>{
  const frame=swing(620)
  expect(clearance(frame).errors).toEqual([])
  const clash=clearance({...frame,lamp:{...frame.lamp,center:frame.sena.portrait.seat.origin}})
  expect(clash.errors.join(' ')).toMatch(/signal.*head/)
})

import {inspectSwing} from '../examples/life/umbra/cabin.mts'

it('carries the actual lantern across the face, behind the visor and clear again',()=>{
  const front=inspectSwing(565,264)
  expect(front.coveredFace).toBeGreaterThan(500)
  const behind=inspectSwing(623,264)
  expect(behind.behindVisor).toBeGreaterThan(60)
  const clear=inspectSwing(734,264)
  expect(clear.behindVisor+clear.coveredFace).toBe(0)
  expect(clear.lantern).toBeGreaterThan(500)
})

it('holds the fingers back until the returning lamp passes',()=>{
  expect(clearance(swing(677)).errors).toEqual([])
})

import {cabin} from '../examples/life/umbra/cabin.mts'
import {raster} from '../examples/life/return/drawing.mts'

it('leaves a gap between the open glove and the visor',()=>{
  expect(clearance(swing(706)).errors).toEqual([])
})

it('pins the bright core to the glass in the shooting camera',()=>{
  const pose=swing(550),p=pose.sena
  const plate=pose.camera.plate(p.place,p.place.local(p.eye))
  const [x,y]=plate.project(pose.lamp.center)
  const image=raster(cabin(pose).image(['Crystal']),960)
  const core=brightest(image.pixels,Math.round(x/2),Math.round(y/2))
  expect(Math.hypot(core[0]-x/2,core[1]-y/2)).toBeLessThan(2.2)
})

function brightest(raw:Buffer,x:number,y:number){
  let count=0,u=0,v=0
  for(let i=-25;i<=25;i++)for(let j=-25;j<=25;j++){
    const k=((y+i)*960+x+j)*4
    if(raw[k+1]!<249||raw[k+2]!<195||raw[k+3]!<248)continue
    count++
    u+=x+j
    v+=y+i
  }
  return [u/count,v/count] as const
}

it('keeps the returning light behind the dark band on Sena’s cap',()=>{
  const pose=swing(623),p=pose.sena
  const plate=pose.camera.plate(p.place,p.place.local(p.eye))
  const [x,y]=plate.project(pose.lamp.center).map(a=>Math.round(a/2))
  const {pixels}=raster(cabin(pose).image(['Crystal']),960)
  const visor=(y!-32)*960+x!+28
  expect(pixels[visor*4+3]).toBe(0)
})

import {transit} from '../examples/life/umbra/clearance.mts'

it('rejects a lamp that jumps through the skull between two clear exposures',()=>{
  const pose=swing(623)
  const at=(x:number)=>clearance({...pose,lamp:{center:[x,7.12,.13],angle:0}})
  const a=at(-1.6),b=at(1.6)
  expect(a.errors.concat(b.errors)).toEqual([])
  expect(transit(a,b).errors.join(' ')).toMatch(/signal.*head/)
  expect(transit(a,at(-1.52)).errors).toEqual([])
})

import {digest} from '../src/film/storage/model.ts'

it('keeps the full depth and material registration in the three finishes',()=>{
  const pose=swing(623),records:string[]=[]
  for(const pass of ['lines','flat','color'] as const){
    cabin(pose,pass,c=>{
      const d=digest(Buffer.from(c.depth.buffer)),owners=digest(Buffer.from(c.ids.buffer))
      records.push([c.ox,c.oy,c.scale,d,owners].join('/'))
    })
  }
  expect(records).toHaveLength(3)
  expect(new Set(records).size).toBe(1)
})
