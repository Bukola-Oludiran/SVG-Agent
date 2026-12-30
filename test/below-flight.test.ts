import {expect,it} from 'vitest'
import {preview as ending} from '../examples/life/umbra/ends.mts'
import {preview} from '../examples/life/below/race.mts'
import {levels} from '../examples/life/lantern/stage.mts'

it('inherits the actual last exposure of The Shadow Line, including every drawing level',()=>{
  const before=ending(1800)
  const after=preview(1)
  for(const key of levels)expect(after.layers[key]===before.layers[key],key).toBe(true)
  expect(after.image()===before.image()).toBe(true)
})

import {race} from '../examples/life/below/race.mts'

it('folds the blue wings while the projected bird keeps flapping below',()=>{
  const open=race(1),glide=race(54),last=race(85)
  expect(glide.span).toBeLessThan(.49*open.span)
  expect(last.bird.x-last.echo.x).toBeGreaterThan(1060)
  const swings=Array.from({length:17},(_,i)=>race(i+40).tips)
  expect(Math.max(...swings)-Math.min(...swings)).toBeGreaterThan(265)
})

import {ask,contact} from '../examples/life/below/taps.mts'
import {distance2} from '../src/construction/space'

it('sets the bill against one pane exactly on both question cues',()=>{
  const times=[]
  for(let t=515;t<640;t++){
    const {bill,eye}=ask(t)
    expect(eye[0]).toBeGreaterThan(bill[0]+50)
    if(distance2(bill,contact)<.01)times.push(t)
    else expect(bill[0]).toBeGreaterThan(contact[0])
  }
  expect(times).toEqual([581,606])
})

import {iris,release} from '../examples/life/below/hatch.mts'

it('turns the rim to retract the blades and gives the bird space before it emerges',()=>{
  const gaps=Array.from({length:138},(_,i)=>iris(928+i).radius)
  expect(gaps[0]).toBe(0)
  expect(gaps.at(-1)).toBeGreaterThan(371)
  expect(gaps.every((r,i)=>i===0||r>=gaps[i-1]!)).toBe(true)
  for(let t=928;t<=1065;t++){
    const {through,bound}=release(t)
    if(through)expect(iris(t).radius).toBeGreaterThan(bound)
  }
  expect(release(1065).through).toBe(true)
})

import {preview as open} from '../examples/life/below/window.mts'
import {validate} from '../examples/life/return/drawing.mts'

it('draws the copper plumage with the same eyes, bill and wings as the shadow',()=>{
  const first=open(928)
  expect(first.layers.Shadows).toContain('fledgling')
  for(const t of [941,975,1018,1041,1065,1066,1117,1146])validate(open(t).image())
  const little=open(1099)
  expect(little.layers.Flight).toContain('url(#sunset12)')
  expect(little.layers.Flight.match(/data-part="primary"/g)).toHaveLength(12)
})

import {raster} from '../examples/life/return/drawing.mts'

it('keeps the dawn visible across the fully open lens when the camera comes close',()=>{
  for(const t of [1042,1065,1066,1101]){
    const art=open(t).image([t<1066?'Rear':'Deck'])
    const img=raster(art,703)
    const point=(x:number,y:number)=>img.pixels[(Math.floor(y*img.height)*img.width+Math.floor(x*img.width))*4]!
    expect(point(.618,.684),String(t)).toBeGreaterThan(140)
  }
},30000)

import {firstLook} from '../examples/life/below/window.mts'
import {perch} from '../examples/life/below/perch.mts'
import {hatchling} from '../examples/life/below/copper.mts'

it('loads the perch on both claws before the catch gives way',()=>{
  for(let t=1066;t<=1134;t++){
    const {feet}=hatchling(firstLook(t))
    const {marks}=perch(t)
    for(let i=0;i<2;i++)expect(distance2(feet[i]!,marks[i]!)).toBeLessThan(.001)
  }
  const toe=hatchling(firstLook(1146)).feet[0]!
  expect(distance2(toe,perch(1146).marks[0]!)).toBeGreaterThan(180)
})

import {fall} from '../examples/life/below/flight.mts'
import {dist} from '../src/construction/space'

it('accelerates into a fall, keeps the two bodies apart, then climbs after a wingbeat',()=>{
  const dive=Array.from({length:314},(_,i)=>fall(i+1147))
  expect(fall(1191).velocity[1]).toBeLessThan(fall(1154).velocity[1]-2)
  expect(fall(1387).velocity[1]).toBeLessThan(0)
  expect(fall(1427).velocity[1]).toBeGreaterThan(0)
  expect(fall(1460).pose[1]).toBeGreaterThan(fall(1404).pose[1]+3)
  expect(Math.min(...dive.map(d=>dist(d.pose,d.lead)))).toBeGreaterThan(1)
  expect(fall(1264).lead[1]).toBeGreaterThan(fall(1264).pose[1])
  expect(fall(1360).lead[1]).toBeLessThan(fall(1360).pose[1])
})

import {company} from '../examples/life/below/dive.mts'
it('separates the two faces during the dive and frames the first wingbeat',()=>{
  for(let t=1147;t<=1460;t++){
    const {blue,chick}=company(t)
    const [x,y]=chick.eye
    expect(x,String(t)).toBeGreaterThan(48)
    expect(x,String(t)).toBeLessThan(1872)
    expect(y,String(t)).toBeGreaterThan(37)
    expect(y,String(t)).toBeLessThan(1043)
    if(t>=1249&&t<1387)expect(distance2(chick.eye,blue.eye),String(t)).toBeGreaterThan(218)
  }
})

import {preview as air} from '../examples/life/below/air.mts'

it('prints the drop, dive and first climb at a shared exposure with the correct foreground order',()=>{
  for(const t of [1147,1190,1248,1249,1305,1348,1387,1399,1429,1460]){
    const art=air(t)
    validate(art.image())
    expect(art.layers.Flight).toContain(t>=1348&&t<=1386?'hourbird':'fledgling')
    expect(raster(art.image(),448).pixels.length).toBe(448*252*4)
  }
},30000)

import {viaduct,preview as bridge} from '../examples/life/below/crossing.mts'

it('brings the train to rest above the suspended clock and clears the station before banking away',()=>{
  expect(viaduct(88).nose[0]).toBeGreaterThan(viaduct(185).nose[0]+700)
  for(const t of [88,111,156,187,205,1573,1614,1668]){
    const {nose,eye,rail,car}=viaduct(t)
    expect(car(0,-2.064,0)[1]).toBeGreaterThanOrEqual(-2.065)
    expect(rail[1]).toBeLessThan(eye[1]-100)
    const q=bridge(t)
    validate(q.image())
    expect(q.layers.Deck).toContain('viaduct')
    expect(q.layers.Middle).toContain('zephyr')
    if(t===205)expect(Math.abs(eye[0]-960)).toBeLessThan(240)
    if(t===1668)expect(nose[0]).toBeLessThan(540)
  }
},30000)

import {meeting,preview as find} from '../examples/life/below/find.mts'

it('frames two opposing bills with space between them and lets the second blink answer the first',()=>{
  let gap=1000
  for(let t=313;t<393;t++){
    const {blue,small}=meeting(t)
    expect(blue.eye[0]).toBeGreaterThan(blue.beak[0])
    expect(small.eye[0]).toBeLessThan(small.bill[0])
    expect(small.eye[0]).toBeGreaterThan(68)
    expect(blue.eye[0]).toBeLessThan(1780)
    gap=Math.min(gap,blue.beak[0]-small.bill[0])
  }
  expect(gap).toBeGreaterThan(99)
  expect(gap).toBeLessThan(480)
  expect(meeting(350).shut).toEqual([1,0])
  expect(meeting(365).shut).toEqual([0,1])
  for(const t of [313,350,365,392])validate(find(t).image())
})

import {count,preview as coda} from '../examples/life/below/finale.mts'

function separated(t:number,eyes:ReturnType<typeof count>['lead']['eye'][]){
  for(const a of eyes){
    expect(a[0]).toBeGreaterThan(127)
    expect(a[1]).toBeGreaterThan(132)
    for(const b of eyes)if(a!==b)expect(distance2(a,b),String(t)).toBeGreaterThan(341)
  }
}

it('ends with two birds, each followed by a separate projection of its own wingbeats',()=>{
  for(let t=1669;t<=1800;t++){
    const {blue,copper,lead,follow,shadow}=count(t)
    expect(distance2(lead.eye,shadow(blue.eye))).toBeLessThan(.001)
    expect(distance2(follow.bill,shadow(copper.bill))).toBeLessThan(.001)
    if(t<1740)continue
    separated(t,[blue.eye,lead.eye,copper.eye,follow.eye])
    expect(Math.max(...lead.tips),String(t)).toBeLessThan(988)
  }
  for(const t of [1669,1718,1764,1800]){
    const art=coda(t)
    validate(art.image())
    for(const key of ['Shadows','Flight'] as const)expect(art.layers[key]).toMatch(/hourbird/)
    for(const key of ['Shadows','Flight'] as const)expect(art.layers[key]).toMatch(/fledgling/)
  }
})
