import {expect,it} from 'vitest'
import {stationPlan,preview} from '../examples/life/below/crossing.mts'
import {validate} from '../examples/life/return/drawing.mts'

it('selects volumes, attached marks and depth layers independently during each station pass',()=>{
  for(const f of [93,1658]){
    const plan=stationPlan(f)
    expect(plan.dome).toBe('solid')
    expect(plan.turrets).toBe('solid')
    expect(plan.lock).toBe('solid')
    expect(plan.windows).toBe('flat')
    expect(plan.skyline).toBe('layers')
    const image=preview(f)
    validate(image.image())
    const set=image.layers.Deck
    expect(set.includes('data-part="vault"')).toBe(true)
    expect(set.match(/data-part="turret"/g)).toHaveLength(4)
    expect(set.includes('data-part="window-mark"')).toBe(true)
    expect(set.includes('data-part="casing"')).toBe(true)
    expect(image.layers.Distance.includes('skyline-layers')).toBe(true)
  }
})

it('narrows a turret inlay as it goes around the curved side of the set',()=>{
  const deck=preview(180).layers.Deck
  const tower=deck.split('<g data-part="turret">')[1]!
  const widths=Array.from(tower.matchAll(/<path d="([^"]+)" fill="url\(#gem\)"/g),match=>{
    const xy=match[1]!.slice(1,-1).split('L').map(p=>p.split(' ').map(Number))
    const span=(i:number)=>Math.max(...xy.map(v=>v[i]!))-Math.min(...xy.map(v=>v[i]!))
    return span(0)/span(1)
  })
  expect(Math.max(...widths)).toBeGreaterThan(.8)
  expect(Math.min(...widths)).toBeLessThan(.5)
})

it('turns a new thread spool through profile without switching the painted side or using its name',async()=>{
  const {tracking}=await import('../src/construction/travel/course')
  const {turning,wall}=await import('../src/construction/clockwork/round')
  const {planDepth}=await import('../src/construction/camera-depth')
  const camera=(f:number)=>tracking([0,0,0],52+f*19,0,50,6)
  const sample=()=>({points:[{name:'flange',world:[0,0,-.72] as [number,number,number],flat:[0,0,.72] as [number,number,number]}]})
  const plan=(id:string)=>planDepth({shot:'bench',first:0,last:4,width:1920,height:1080,
    camera,parts:[{id,sample,modes:['flat','solid']}]})[0]!
  expect(plan('thread').mode).toBe('solid')
  expect(plan('anything').mode).toEqual(plan('thread').mode)
  for(const f of [0,1,2,3,4]){
    const view=camera(f)
    const spool=turning(([x,y,z])=>[960+300*(x*view.x[0]+z*view.x[2]),540+300*y])
    expect(Math.cos(spool.centre)).toBeGreaterThan(.999)
    expect(wall(spool,{r:.84,lo:-.72,hi:.72})).toMatch(/^M.*Z$/)
  }
})

it('keeps the real housing for the exit below the station while the camera banks',async()=>{
  const {preview:falling}=await import('../examples/life/below/air.mts')
  expect(falling(1147).layers.Deck.includes('data-part="casing"')).toBe(true)
  expect(falling(1152).layers.Deck.includes('data-part="pinion-wall"')).toBe(true)
})

it('culls the housing once its last tooth has left the top of the frame',async()=>{
  const {preview:falling}=await import('../examples/life/below/air.mts')
  const {raster}=await import('../examples/life/return/drawing.mts')
  const last=falling(1248)
  expect(last.layers.Deck.includes('data-part="casing"')).toBe(false)
  expect(raster(last.image(),448).width).toBe(448)
})
