import {expect,it} from 'vitest'
import {digest} from '../src/film/storage/model'
import {raster,validate} from '../examples/life/return/drawing.mts'
import {lockStudy} from '../examples/life/below/lock.mts'

function middleWidth(angle:number){
  const image=lockStudy({azimuth:angle,elevation:0,pass:'silhouette'})
  validate(image)
  const {width,height,pixels}=raster(image,960)
  const row=height/2*width
  let count=0
  for(let i=0;i<width;i++)if(pixels[(row+i)*4+3]!>127)count++
  return count
}

it('replaces the face of the lock with its continuous wall when seen on edge',()=>{
  const width=middleWidth(90)
  expect(width).toBeGreaterThan(40)
  expect(width).toBeLessThan(125)
  expect(middleWidth(0)).toBeGreaterThan(width*4)
  expect(middleWidth(270)).toBeCloseTo(width,-1)
  expect(lockStudy({azimuth:176,elevation:12,pass:'color'})).toContain('rear-plate')
})

it('uses the shot plan for the lock and keeps the tip on the original glass',async()=>{
  const {portrait}=await import('../examples/life/below/portrait.mts')
  const {drawing,spot,tip}=portrait(796,'color',6)
  const {Deck}=drawing.layers
  validate(drawing.image())
  expect(Deck).toContain('data-part="casing"')
  expect(Deck).toContain('data-part="inner-wall"')
  expect(Deck).toContain('data-part="pinion-wall"')
  expect(Deck).toContain('data-part="glass-surface"')
  // The full Front level digest from the independently archived release, late take.
  expect(digest(drawing.image(['Front']))).toBe('5b4069719eb54864f6de63c7cebcdf725c7af03ba40339ebb53d0944e39cfa57')
  expect(Math.hypot(spot[0]-tip[0],spot[1]-tip[1])).toBeLessThan(.01)
},60000)

it('shows the recessed lock, the pivot and the solid hatchling in the perch shot',async()=>{
  const {preview}=await import('../examples/life/below/window.mts')
  const a=preview(1081),b=preview(1128)
  for(const frame of [a,b]){
    validate(frame.image())
    expect(frame.layers.Deck.includes('inner-wall')).toBe(true)
    expect(frame.layers.Rear.includes('latch-side')).toBe(true)
    expect(frame.layers.Flight.includes('lens-port')).toBe(true)
  }
  expect(a.layers.Rear===b.layers.Rear).toBe(false)
})

it('holds the solid hatchling behind the iris until the blades have cleared it',async()=>{
  const {preview}=await import('../examples/life/below/window.mts')
  const closed=preview(940),half=preview(1005),clear=preview(1042)
  const atCentre=(t:ReturnType<typeof preview>)=>t.layers.Flight.includes('lens-port')
  expect(atCentre(closed)||atCentre(half)).toBe(false)
  expect(half.layers.Rear.includes('lens-port')).toBe(true)
  expect(half.layers.Rear.includes('aperture12')).toBe(true)
  expect(atCentre(clear)).toBe(true)
  for(const shot of [closed,half,clear])validate(shot.image())
})

it('checks real visible masks of the wall and the two hubs with no lighting or lens effects', async()=>{
  const {reviewAngle}=await import('../examples/life/below/review-depth.mts')
  for(const angle of [0,-32,86,141,180,243]){
    const check=reviewAngle(angle,9)
    check.forEach(shot=>{
      expect(shot.flat.includes('Gradient')).toBe(false)
      expect(/(fill|stroke)="url/.test(shot.flat)).toBe(false)
      validate(shot.flat)
    })
    if(angle===86)expect(check[0]!.checked).toContain('casing')
    if(angle===180)expect(check[2]!.checked).toContain('hub-starboard')
  }
},30000)

it('shows the near gear edges across the casing in a side view and hides the opposite gears',async()=>{
  const {lockView}=await import('../examples/life/below/lock.mts')
  const {casing}=await import('../examples/life/below/barrel.mts')
  const {doc}=await import('../examples/life/station/style.mts')
  const {withoutLight}=await import('../examples/life/below/proof-ink.mts')
  const q={azimuth:90,elevation:0,pass:'flat'} as const
  const axis=lockView(q)
  const metal=raster(doc(withoutLight(casing(axis))),1920).pixels
  const full=raster(lockStudy(q),1920).pixels
  function changed(y:number){
    const [i,j]=axis.project([729,y,-119]).map(Math.round) as [number,number]
    let count=0
    for(let x=i-5;x<=i+5;x++)if(metal[(j*1920+x)*4]!==full[(j*1920+x)*4])count++
    return count
  }
  expect(changed(207)).toBeGreaterThan(7)
  expect(changed(-207)).toBeLessThan(2)
})

it('keeps the gear behind the filigree through a tangent change',()=>{
  const tangent=Math.asin(Math.tan(12*Math.PI/180)*207/729)*180/Math.PI
  const side=(azimuth:number)=>raster(lockStudy({azimuth,elevation:12,pass:'flat'}),960).pixels
  const a=side(tangent-.0001),b=side(tangent+.0001)
  let jumps=0
  for(let i=0;i<a.length;i+=4)if(Math.abs(a[i]!-b[i]!)>80)jumps++
  expect(jumps).toBeLessThan(15)
})
